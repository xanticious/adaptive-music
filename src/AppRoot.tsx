import { useEffect, useRef } from 'react'
import { useSelector } from '@xstate/react'
import {
  appActor,
  documentActor,
  libraryActor,
  notesEditorActor,
  qwertyPianoActor,
  sendNotesEditor,
  songEditorActor,
  transportActor,
} from './machines/appActor'
import { exportSong } from './model'
import { sendTransport } from './machines/transportActor'
import type { AppMachineEvent } from './machines/appMachine'
import { navigateTo } from './machines/appMachine'
import { findLibraryEntry } from './machines/libraryMachine'
import { routeNeedsDirtyPrompt } from './machines/editorNavigation'
import { DRAFT_SONG_ENTRY_ID } from './machines/routes'
import { partExists } from './model'
import { Landing } from './editor/Landing'
import { NotesEditor } from './editor/NotesEditor'
import { SongEditor } from './editor/SongEditor'
import { PlayerHost } from './player/PlayerHost'
import { QwertyPianoPage } from './editor/QwertyPianoPage'
import './editor/editor.css'

export function AppRoot() {
  const lastDocumentRef = useRef<unknown>(null)

  useEffect(() => {
    const onPopState = () => {
      appActor.send({ type: 'popstate' })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const sub = documentActor.subscribe((state) => {
      const pending = state.context.pendingNavigateRoute
      if (!pending) return
      navigateTo(appActor.send.bind(appActor), pending)
      documentActor.send({ type: 'navigate.acked' })
    })
    return () => sub.unsubscribe()
  }, [])

  const route = useSelector(appActor, (s) => s.context.route)
  const documentContext = useSelector(documentActor, (s) => s.context)
  const libraryEntries = useSelector(libraryActor, (s) => s.context.entries)
  const songEditorContext = useSelector(songEditorActor, (s) => s.context)
  const notesEditorContext = useSelector(notesEditorActor, (s) => s.context)
  const qwertyPianoContext = useSelector(qwertyPianoActor, (s) => s.context)
  const transportSnapshot = useSelector(transportActor, (s) => s.context.snapshot)
  const document = documentContext.document

  useEffect(() => {
    if (lastDocumentRef.current !== document) {
      lastDocumentRef.current = document
      if (document) {
        songEditorActor.send({ type: 'document.replaced' })
        notesEditorActor.send({ type: 'document.replaced' })
      }
    }
  }, [document])

  useEffect(() => {
    if (route.page !== 'notes') return
    const targetId = route.songEntryId
    if (targetId === DRAFT_SONG_ENTRY_ID) {
      if (!document) documentActor.send({ type: 'open.new' })
      return
    }
    if (document && documentContext.sourceEntryId === targetId) return
    const entry = findLibraryEntry(libraryEntries, targetId)
    if (!entry) {
      navigateTo(appActor.send.bind(appActor), { page: 'editor' })
      return
    }
    if (documentContext.sourceEntryId !== targetId) {
      documentActor.send({ type: 'open.library', entryId: entry.id, raw: entry.raw })
    }
  }, [route, document, documentContext.sourceEntryId, libraryEntries])

  useEffect(() => {
    if (route.page === 'notes' && document && !partExists(document, route.partId)) {
      navigateTo(appActor.send.bind(appActor), { page: 'editor' })
    }
  }, [route, document])

  useEffect(() => {
    if (!document) return
    sendTransport({ type: 'document.load', raw: exportSong(document) })
  }, [document])

  useEffect(() => {
    if (route.page === 'notes' || route.page === 'qwertyPiano') {
      sendTransport({ type: 'song.stop' })
    }
  }, [route.page])

  const appSend = (event: AppMachineEvent) => {
    if (event.type === 'navigate') {
      const from = appActor.getSnapshot().context.route
      if (routeNeedsDirtyPrompt(from, event.route)) {
        documentActor.send({ type: 'request.navigate', route: event.route })
        const snap = documentActor.getSnapshot().context
        if (snap.pendingConfirm || snap.pendingNavigateRoute) return
      }
    }
    appActor.send(event)
  }

  switch (route.page) {
    case 'landing':
      return <Landing send={appSend} />
    case 'player':
      return <PlayerHost send={appSend} />
    case 'qwertyPiano':
      return (
        <QwertyPianoPage
          context={qwertyPianoContext}
          send={qwertyPianoActor.send.bind(qwertyPianoActor)}
          appSend={appSend}
        />
      )
    case 'editor':
      return (
        <SongEditor
          documentContext={documentContext}
          songEditorContext={songEditorContext}
          libraryEntries={libraryEntries}
          appSend={appSend}
          documentSend={documentActor.send.bind(documentActor)}
          songEditorSend={songEditorActor.send.bind(songEditorActor)}
          librarySend={libraryActor.send.bind(libraryActor)}
          transportSnapshot={transportSnapshot}
          transportSend={sendTransport}
        />
      )
    case 'notes':
      return (
        <NotesEditor
          document={document}
          documentContext={documentContext}
          partId={route.partId}
          notesContext={notesEditorContext}
          appSend={appSend}
          documentSend={documentActor.send.bind(documentActor)}
          notesSend={sendNotesEditor}
          transportSnapshot={transportSnapshot}
          transportSend={sendTransport}
        />
      )
  }
}
