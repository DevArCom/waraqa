# Contributing to Waraqa

Thank you for helping make Arabic PDFs easier to read. Issues and pull requests are welcome in Arabic or English.

<p dir="rtl">يمكنك كتابة البلاغات وطلبات الدمج بالعربية أو الإنجليزية.</p>

## Reporting a PDF that shows or copies Arabic wrongly

How Arabic text behaves depends mostly on how the PDF was made, so the file itself is the most useful thing you can share. Open an issue and include:

1. **The PDF, or a small sample that shows the problem.** Never attach a private document. If yours is confidential, try to reproduce the problem with a public page made the same way, such as a paragraph printed to PDF from Google Docs.
2. **How the PDF was made**, if you know: Chrome's "Save as PDF", Google Docs, Microsoft Word, LibreOffice, a scanner, InDesign…
3. **Where you ran Waraqa:** in a browser (which one) or as the desktop app (on which operating system).
4. **What you did:** the page number, and the word you searched for or the lines you selected.
5. **What you expected and what you got.** For copy problems, paste both texts in a code block so nothing gets reformatted:

   ```text
   Expected: القراءة متعة
   Got:      ةعتم ةءارقلا
   ```

6. **A screenshot** of the page, if it helps.

Typical problems: words or lines come out reversed, letters come out disconnected, search finds nothing, numbers are flipped, or diacritics land on the wrong letter.

## Other bugs and ideas

Open an issue with the steps to reproduce the bug. Before suggesting a feature, check the roadmap in the [README](README.md#roadmap).

## Working on the code

See [Quick start](README.md#quick-start) for the requirements. In short:

```bash
npm install
npm run dev            # web app on http://localhost:5173
npm run dev:desktop    # desktop app (needs Rust and the Tauri prerequisites)
```

Arabic text handling lives in [`src/core/text/`](src/core/text) (reading order, line rebuilding, search folding), search in [`src/core/search/`](src/core/search), and copying in [`src/core/pdf/text-layer-copy.ts`](src/core/pdf/text-layer-copy.ts).

## Pull requests

- Keep each pull request to one change. For a larger one, open an issue first so we can agree on the approach.
- Before you push, run `npm run lint` and `npm run build`. CI runs the type check and the web build on every pull request.
- If you change how Arabic text is handled, say which PDF you tested with and show the text before and after.
- Add any new interface text in both Arabic and English, in [`src/i18n/messages.ts`](src/i18n/messages.ts).
- Commit messages follow the style of the history: `feat: …`, `fix: …`, `docs: …`, `ci: …`.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
