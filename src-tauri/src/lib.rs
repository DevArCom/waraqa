//! Waraqa's desktop shell: one reader window around the web app, plus the
//! PDFs the system asks it to open (double-click, "Open with", a path on the
//! command line, or another launch while it is already running).

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Emitter, Manager, Window};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_fs::FsExt;

/// Event that tells the page new files are waiting in [`take_opened_files`].
const FILES_OPENED: &str = "files-opened";

/// PDFs the system asked the app to open, until the page takes them.
#[derive(Default)]
struct OpenedFiles(Mutex<Vec<PathBuf>>);

fn is_pdf(path: &Path) -> bool {
    path.is_file()
        && path
            .extension()
            .is_some_and(|extension| extension.eq_ignore_ascii_case("pdf"))
}

/// The PDF paths among a launch's arguments. The first argument is the
/// program itself; relative paths are resolved against the folder the app
/// was launched from.
fn pdf_arguments<A: Into<PathBuf>>(args: impl IntoIterator<Item = A>, cwd: &Path) -> Vec<PathBuf> {
    args.into_iter()
        .skip(1)
        .map(|arg| cwd.join(arg.into()))
        .filter(|path| is_pdf(path))
        .collect()
}

/// Lets the page read these files, and only these, then queues them and
/// tells the page. Queuing covers a launch with files, when the page is
/// not listening yet.
fn open_files(app: &AppHandle, paths: Vec<PathBuf>) {
    if paths.is_empty() {
        return;
    }
    let scope = app.fs_scope();
    for path in &paths {
        let _ = scope.allow_file(path);
    }
    app.state::<OpenedFiles>()
        .0
        .lock()
        .expect("opened files lock")
        .extend(paths);
    let _ = app.emit(FILES_OPENED, ());
}

/// Hands the page the files waiting to be opened, each once.
#[tauri::command]
fn take_opened_files(state: tauri::State<'_, OpenedFiles>) -> Vec<PathBuf> {
    std::mem::take(&mut *state.0.lock().expect("opened files lock"))
}

/// Asks where to save a PDF with the system's Save dialog, then writes it
/// there. The page sends only the bytes, a suggested name and, optionally,
/// the path of the file it came from (to start the dialog in its folder).
/// It has no write access of its own: this writes the one file the user
/// picks, and nothing else. Resolves to the path, or nothing if cancelled.
#[tauri::command]
async fn save_pdf(window: Window, request: Request<'_>) -> Result<Option<PathBuf>, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("expected the PDF's bytes".into());
    };
    let header = |name: &str| {
        request
            .headers()
            .get(name)
            .and_then(|value| value.to_str().ok())
            .map(percent_decode)
    };

    let mut dialog = window
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter("PDF", &["pdf"]);
    if let Some(name) = header("x-file-name") {
        dialog = dialog.set_file_name(name);
    }
    if let Some(folder) =
        header("x-near-path").and_then(|path| Path::new(&path).parent().map(Path::to_path_buf))
    {
        dialog = dialog.set_directory(folder);
    }
    let Some(picked) = dialog.blocking_save_file() else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|error| error.to_string())?;
    write_replacing(&path, bytes).map_err(|error| error.to_string())?;
    Ok(Some(path))
}

/// Writes beside `path`, then moves the result into place, so a failed
/// write never leaves half a PDF where a whole one was.
fn write_replacing(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut temporary = path.as_os_str().to_owned();
    temporary.push(".waraqa-saving");
    let temporary = PathBuf::from(temporary);
    std::fs::write(&temporary, bytes)?;
    std::fs::rename(&temporary, path).inspect_err(|_| {
        let _ = std::fs::remove_file(&temporary);
    })
}

/// Decodes a header value the page encoded with encodeURIComponent.
fn percent_decode(value: &str) -> String {
    let bytes = value.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        let escaped = bytes
            .get(index + 1..index + 3)
            .and_then(|pair| std::str::from_utf8(pair).ok())
            .and_then(|pair| u8::from_str_radix(pair, 16).ok());
        match (bytes[index], escaped) {
            (b'%', Some(byte)) => {
                decoded.push(byte);
                index += 3;
            }
            (byte, _) => {
                decoded.push(byte);
                index += 1;
            }
        }
    }
    String::from_utf8_lossy(&decoded).into_owned()
}

fn bring_to_front(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    // Registered first, as the plugin requires: a second launch (say, a
    // double-click on another PDF) hands its files to this window and exits.
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            open_files(app, pdf_arguments(args, Path::new(&cwd)));
            bring_to_front(app);
        }));
    }

    builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(OpenedFiles::default())
        .invoke_handler(tauri::generate_handler![take_opened_files, save_pdf])
        .setup(|app| {
            let cwd = std::env::current_dir().unwrap_or_default();
            // args_os: a file name that isn't valid Unicode must not crash the launch.
            open_files(app.handle(), pdf_arguments(std::env::args_os(), &cwd));

            // The page shows the window after its first paint, so it never
            // flashes white or in the wrong theme. If that never comes,
            // show it anyway.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(3));
                if let Some(window) = handle.get_webview_window("main") {
                    if !window.is_visible().unwrap_or(true) {
                        let _ = window.show();
                    }
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building Waraqa")
        .run(|_app, _event| {
            // macOS hands "Open with" files to a running app as an event,
            // not as arguments.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = _event {
                let paths = urls
                    .into_iter()
                    .filter_map(|url| url.to_file_path().ok())
                    .filter(|path| is_pdf(path))
                    .collect();
                open_files(_app, paths);
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_names_sent_with_encode_uri_component() {
        assert_eq!(percent_decode("english.pdf"), "english.pdf");
        // "ورقة (مدمج).pdf" as encodeURIComponent sends it.
        assert_eq!(
            percent_decode("%D9%88%D8%B1%D9%82%D8%A9%20(%D9%85%D8%AF%D9%85%D8%AC).pdf"),
            "ورقة (مدمج).pdf"
        );
        assert_eq!(
            percent_decode("C%3A%5CUsers%5Ca%20b%5Cfile.pdf"),
            "C:\\Users\\a b\\file.pdf"
        );
        // A stray or cut-off escape is kept as it is.
        assert_eq!(percent_decode("100%"), "100%");
        assert_eq!(percent_decode("%zz%4"), "%zz%4");
    }

    #[test]
    fn replaces_a_file_through_a_temporary_one() {
        let folder = std::env::temp_dir().join(format!("waraqa-save-test-{}", std::process::id()));
        std::fs::create_dir_all(&folder).unwrap();
        let path = folder.join("copy.pdf");
        std::fs::write(&path, b"old").unwrap();
        write_replacing(&path, b"new").unwrap();
        assert_eq!(std::fs::read(&path).unwrap(), b"new");
        assert!(!folder.join("copy.pdf.waraqa-saving").exists());
        std::fs::remove_dir_all(&folder).unwrap();
    }
}
