/*
 * Constants replaced at build time (see `define` in vite.config.ts).
 *
 * Desktop-only code sits behind `__DESKTOP__`, which is the literal `false`
 * in the web build, so the bundler drops those branches and the Tauri code
 * they import never reaches the browser bundle. Check `isDesktopShell()`
 * as well: a desktop dev build can still be opened in a plain browser.
 */

/** True in the desktop (Tauri) build, false in the web build. */
declare const __DESKTOP__: boolean

/** The desktop build's operating system: 'windows', 'darwin' or 'linux'; '' on the web. */
declare const __DESKTOP_PLATFORM__: string
