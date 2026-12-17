<div align="center">

**English** · [العربية](README.ar.md)

<br />

<img src="app-icon.svg" alt="Waraqa logo" width="112" />

<h1>Waraqa · ورقة</h1>

<p><b>A light, fast, local-first PDF reader for Arabic and English, as a web app and a desktop app built with Tauri v2.</b></p>

[![Download Waraqa for Windows, macOS and Linux](https://img.shields.io/badge/Download-Windows_%7C_macOS_%7C_Linux-F4C430?style=for-the-badge&logo=github&logoColor=white&labelColor=2D5B8C)](https://github.com/DevArCom/waraqa/releases/latest)

![Status: early development](https://img.shields.io/badge/status-early_development-F4C430?style=flat-square&labelColor=2D5B8C)
![Web and Desktop](https://img.shields.io/badge/Web_%2B_Desktop-2D5B8C?style=flat-square)
![Tauri v2](https://img.shields.io/badge/Tauri_v2-2D5B8C?style=flat-square&logo=tauri&logoColor=white)
![Local-first](https://img.shields.io/badge/Local--first-2D5B8C?style=flat-square)

</div>

<p align="center">
  <img src="docs/assets/screenshot-ar-dark.png" alt="Waraqa in dark mode with its Arabic interface: an Arabic guide open beside its outline, and a search for القراءة highlighting its matches" width="860" />
</p>

## Why Waraqa?

Open an Arabic PDF exported from Chrome or Google Docs in many readers and search for a word: nothing comes up. Copy a sentence and it pastes backwards, or as disconnected letter shapes. Waraqa is built to fix exactly that, and to be a calm, private place to read in Arabic and English.

- **Arabic search and copy that work.** Chrome and Google Docs often store Arabic glyph by glyph, in the order the glyphs sit on the page (left to right). Waraqa rebuilds every line from glyph positions and puts it back into reading order with its own implementation of the Unicode bidirectional algorithm. Numbers, dates and percentages stay whole, brackets face the right way, and copied text, even across pages, pastes as plain letters instead of presentation forms. PDFs that store text in reading order, like Word's, work the same way.<br /><sub>Code: [`bidi.ts`](src/core/text/bidi.ts) · [`lines.ts`](src/core/text/lines.ts) · [`text-layer-copy.ts`](src/core/pdf/text-layer-copy.ts)</sub>

- **Smart Arabic search.** Search ignores diacritics (tashkeel) and tatweel, and treats أ إ آ ٱ as ا, so `القراءة` finds `القِرَاءَة`. It also ignores letter case and extra spaces, finds numbers however they appear next to Arabic text (`35%` or `%35`), and steps through matches in reading order, right to left on Arabic lines.<br /><sub>Code: [`normalize.ts`](src/core/text/normalize.ts) · [`page-search.ts`](src/core/search/page-search.ts)</sub>

- **Real RTL and LTR.** The whole interface switches between Arabic (right to left) and English (left to right) in one click, with no reload. Your choice is applied before the first paint, so the app never flashes in the wrong direction. PDF pages are never mirrored: an Arabic document still reads right to left in the English interface. Arabic is the default language.

- **A dark mode made for reading.** Choose how pages look in dark mode:
  - **Dark reading:** pages take the app's dark paper and light ink, and every colour keeps its hue (blue stays blue). It is a single GPU colour filter, so switching themes never redraws a page.
  - **White paper:** pages keep their original colours, which suits photos, charts and scans.

  Until you pick a theme, Waraqa follows your system's light or dark setting.

- **Password-protected PDFs, light on memory.** Protected files open once you enter their password, right inside the file's tab, with show/hide and a clear message for a wrong password. Pages and thumbnails are drawn only as they come near the screen, and pages that scroll far away release their bitmaps, so long documents stay light. While you zoom, the old image stays until the sharp one is ready, so a page never flashes blank.

- **Works offline.** The fonts (Readex Pro, Noto Naskh Arabic and Literata) ship with the app, and so do the files pdf.js loads at runtime: character maps, standard fonts, image decoders and colour profiles. No CDN, no analytics, no uploads: your files are read on your device. The desktop app needs no internet connection at all.

Also included: several PDFs open in tabs, drag and drop, page thumbnails, the document's table of contents, zoom, and go to page.

## Download

Ready-to-install builds of the latest version are on the **[Releases page](https://github.com/DevArCom/waraqa/releases/latest)**. Nothing to build:

| System | File |
|---|---|
| Windows | `Waraqa_<version>_x64-setup.exe`, an installer in Arabic or English |
| macOS, Apple Silicon | `Waraqa_<version>_aarch64.dmg` |
| macOS, Intel | `Waraqa_<version>_x64.dmg` |
| Linux | `Waraqa_<version>_amd64.AppImage`: make it executable, then run it |

The installers are not code-signed yet, so Windows SmartScreen or macOS Gatekeeper may warn you the first time you open Waraqa.

## Quick start

To run Waraqa from source, or build it yourself:

**Requirements:** [Node.js](https://nodejs.org/) 20.19+ or 22.12+. The desktop app also needs [Rust](https://www.rust-lang.org/tools/install) 1.92+ and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your operating system.

### Web

```bash
git clone https://github.com/DevArCom/waraqa.git
cd waraqa
npm install
npm run dev
```

Then open <http://localhost:5173>.

```bash
npm run build         # production build in dist/
npm run preview:web   # serve that build locally
```

### Desktop (Tauri v2)

```bash
npm run dev:desktop     # desktop window with hot reload
npm run build:desktop   # installers for your operating system
npm run tauri -- info   # check your Tauri setup
```

Installers are written to `src-tauri/target/release/bundle/`: NSIS on Windows, `.app` and `.dmg` on macOS, `.deb`, `.rpm` and AppImage on Linux. Each build targets the operating system it runs on.

## Roadmap

Planned, not available yet:

- [ ] Highlights and notes
- [ ] Hand-drawn signature
- [ ] Merge and split PDFs
- [ ] OCR for scanned PDFs

## Built with

![React 19](https://img.shields.io/badge/React_19-2D5B8C?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-2D5B8C?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-2D5B8C?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS_v4-2D5B8C?style=flat-square&logo=tailwindcss&logoColor=white)
![pdf.js](https://img.shields.io/badge/pdf.js-2D5B8C?style=flat-square)
![Tauri v2](https://img.shields.io/badge/Tauri_v2-2D5B8C?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-2D5B8C?style=flat-square&logo=rust&logoColor=white)

| Path | What lives there |
| --- | --- |
| [`src/core/text/`](src/core/text) | Arabic text: bidirectional order, line rebuilding, search folding |
| [`src/core/search/`](src/core/search) | Search inside PDF pages |
| [`src/core/pdf/`](src/core/pdf) | The pdf.js engine and copying in reading order |
| [`src/theme/`](src/theme) | Light and dark themes, and the dark-reading colour filter |
| [`src/i18n/`](src/i18n) | Arabic and English messages and direction |
| [`src/desktop/`](src/desktop) · [`src-tauri/`](src-tauri) | Desktop-only code and the Tauri v2 shell (Rust) |

## Contributing

Waraqa is in early development. Issues and pull requests are welcome. Before you open a pull request, run `npm run lint` and `npm run build`.

If Waraqa is useful to you, starring the repository helps other people find it.

<div align="center">
<br />
<sub>A <a href="https://github.com/DevArCom">DevArCom</a> app · <a href="https://dev-ar.com">dev-ar.com</a></sub>
</div>
