import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppRoot } from './AppRoot'

const root = document.querySelector<HTMLDivElement>('#app')
if (!root) {
  throw new Error('#app mount node missing')
}

createRoot(root).render(
  <StrictMode>
    <AppRoot />
  </StrictMode>
)
