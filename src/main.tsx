import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { unlockSfx } from './game/sfx'

window.addEventListener('pointerdown', unlockSfx, { once: true })
window.addEventListener('keydown', unlockSfx, { once: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
