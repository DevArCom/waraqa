import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'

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
})
