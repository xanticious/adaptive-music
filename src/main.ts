import './style.css'
import { AdaptiveEngine } from './audio/AdaptiveEngine'
import { mountApp } from './ui/render'

const app = document.querySelector<HTMLDivElement>('#app')!
const engine = new AdaptiveEngine()
mountApp(engine, app)