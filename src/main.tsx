import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted fonts, so the desktop build works offline.
import '@fontsource-variable/readex-pro'
import '@fontsource-variable/noto-naskh-arabic'
import '@fontsource-variable/literata'
import './styles/index.css'
import './styles/pdf-text-layer.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
