import { useEffect } from 'react'
import { useSelector } from '@xstate/react'
import { appActor } from './machines/appActor'
import type { AppMachineEvent } from './machines/appMachine'
import { Landing } from './editor/Landing'
import { EditorPlaceholder, NotesPlaceholder } from './editor/EditorPlaceholder'
import { PlayerHost } from './player/PlayerHost'
import './editor/editor.css'

export function AppRoot() {
  useEffect(() => {
    const onPopState = () => {
      appActor.send({ type: 'popstate' })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const route = useSelector(appActor, (s) => s.context.route)

  const send = (event: AppMachineEvent) => {
    appActor.send(event)
  }

  switch (route.page) {
    case 'landing':
      return <Landing send={send} />
    case 'player':
      return <PlayerHost send={send} />
    case 'editor':
      return <EditorPlaceholder send={send} />
    case 'notes':
      return <NotesPlaceholder send={send} partId={route.partId} />
  }
}
