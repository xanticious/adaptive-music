import { useEffect, useRef } from 'react'
import { AdaptiveEngine } from '../audio/AdaptiveEngine'
import { discoverDataSongs, setDataFolderSongs } from '../audio/songs'
import { mountApp } from '../ui/render'

/**
 * Phase 0/2 shell: mounts the existing imperative player UI once.
 * Only mount effects are allowed here until routing lands in phase 2.
 */
export function PlayerHost() {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = hostRef.current
    if (!node) return

    const engine = new AdaptiveEngine()
    let cancelled = false

    void discoverDataSongs()
      .then((entries) => {
        if (!cancelled && entries.length) setDataFolderSongs(entries)
      })
      .finally(() => {
        if (!cancelled) mountApp(engine, node)
      })

    return () => {
      cancelled = true
      engine.stop()
      node.replaceChildren()
    }
  }, [])

  return <div ref={hostRef} className="player-host" />
}