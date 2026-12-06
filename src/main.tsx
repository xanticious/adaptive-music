import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { PlayerHost } from './player/PlayerHost'

const root = document.querySelector<HTMLDivElement>('#app')
if (!root) {
  throw new Error('#app mount node missing')
}

createRoot(root).render(
  <StrictMode>
    <PlayerHost />
  </StrictMode>
)