import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { FONT_FACES } from './lib/fontFaces'
import { registerFonts } from './lib/fonts'

registerFonts(FONT_FACES)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
