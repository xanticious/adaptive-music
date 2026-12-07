import { useEffect, useRef } from 'react'
import { AdaptiveEngine } from '../audio/AdaptiveEngine'
import { discoverDataSongs, setDataFolderSongs } from '../audio/songs'
import type { AppMachineEvent } from '../machines/appMachine'
import { navigateTo } from '../machines/appMachine'
import { routeToPathname } from '../machines/routes'
import { mountApp } from '../ui/render'

type PlayerHostProps = {
  send: (event: AppMachineEvent) => void
}

export function PlayerHost({ send }: PlayerHostProps) {
  const homeHref = routeToPathname({ page: 'landing' })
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

  return (
    <div className="player-host">
      <p className="player-back">
        <a
          href={homeHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(send, { page: 'landing' })
          }}
        >
          ← Home
        </a>
      </p>
      <div ref={hostRef} />
    </div>
  )
}
