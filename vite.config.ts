import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

// The Tauri CLI sets TAURI_ENV_PLATFORM while it runs `npm run dev:web` or
// `npm run build:web` for the desktop app; plain web commands don't.
const desktopPlatform = process.env.TAURI_ENV_PLATFORM ?? ''
const desktop = desktopPlatform !== ''

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // pdf.js loads these at runtime: character maps for CJK text, the 14
    // standard fonts, wasm image decoders (JPEG 2000, JBIG2) and the ICC
    // profile for CMYK colour. Served from /pdfjs/ in dev and in the build,
    // so the desktop app works offline.
    viteStaticCopy({
      targets: [
        {
          src: 'node_modules/pdfjs-dist/{cmaps,standard_fonts,wasm,iccs}/*',
          dest: 'pdfjs',
          rename: { stripBase: 2 },
        },
      ],
    }),
  ],
  // See src/build-flags.d.ts.
  define: {
    __DESKTOP__: JSON.stringify(desktop),
    __DESKTOP_PLATFORM__: JSON.stringify(desktopPlatform),
  },
  // The two builds go to separate folders, so neither overwrites the other.
  build: { outDir: desktop ? 'dist-desktop' : 'dist' },
  // Tauri expects the dev server on a fixed port and prints its own output.
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    // Neither the Rust shell nor the other build's output is part of the page.
    watch: { ignored: ['**/src-tauri/**', '**/dist/**', '**/dist-desktop/**'] },
  },
})
