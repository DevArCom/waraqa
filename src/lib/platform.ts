/** True when running inside the Tauri shell. Pair with `__DESKTOP__` (see build-flags.d.ts). */
export function isDesktopShell(): boolean {
  return '__TAURI_INTERNALS__' in window
}
