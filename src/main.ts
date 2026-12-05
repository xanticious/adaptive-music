import './style.css'
import { AdaptiveEngine } from './audio/AdaptiveEngine'
import { discoverDataSongs, setDataFolderSongs } from './audio/songs'
import { mountApp } from './ui/render'

const app = document.querySelector<HTMLDivElement>('#app')!
const engine = new AdaptiveEngine()

void discoverDataSongs()
  .then((entries) => {
    if (entries.length) setDataFolderSongs(entries)
  })
  .finally(() => {
    mountApp(engine, app)
  })