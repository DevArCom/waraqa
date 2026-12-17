//! Waraqa's desktop shell: one reader window around the web app, plus the
//! PDFs the system asks it to open (double-click, "Open with", a path on the
//! command line, or another launch while it is already running).

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};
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
        .invoke_handler(tauri::generate_handler![take_opened_files])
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
