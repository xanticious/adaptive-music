import { useEffect, useMemo } from 'react'
import { INSTRUMENT_ROLES, type InstrumentRole } from '../audio/patterns'
import type { EngineState } from '../audio/AdaptiveEngine'
import type { AppMachineEvent } from '../machines/appMachine'
import { navigateTo } from '../machines/appMachine'
import type { DocumentMachineEvent } from '../machines/documentMachine'
import type { DocumentMachineContext } from '../machines/documentMachine'
import type {
  NotesEditorMachineContext,
  NotesEditorMachineEvent,
} from '../machines/notesEditorMachine'
import { routeToPathname } from '../machines/routes'
import type { TransportMachineEvent } from '../machines/transportActor'
import {
  chordGroupInNotes,
  noteKey,
  notesForKeys,
  notesShareStart,
  partLabel,
  partNotesForRole,
  partRoleHasNotes,
} from '../model'
import type { Note, SongDocument } from '../model/types'
import { NotesPlaybackSection } from './notes/NotesPlaybackSection'
import { PianoRoll } from './notes/PianoRoll'

const DURATIONS = [1, 2, 4, 8, 12, 16] as const

type NotesEditorProps = {
  document: SongDocument | null
  documentContext: DocumentMachineContext
  partId: string
  notesContext: NotesEditorMachineContext
  appSend: (event: AppMachineEvent) => void
  documentSend: (event: DocumentMachineEvent) => void
  notesSend: (event: NotesEditorMachineEvent) => void
  transportSnapshot: EngineState
  transportSend: (event: TransportMachineEvent) => void
}

export function NotesEditor({
  document,
  documentContext,
  partId,
  notesContext,
  appSend,
  documentSend,
  notesSend,
  transportSnapshot,
  transportSend,
}: NotesEditorProps) {
  const editorHref = routeToPathname({ page: 'editor' })
  const label = document ? partLabel(document, partId) : null
  const title = label ?? partId

  const role = notesContext.role
  const selection = useMemo(() => {
    if (!document) return [] as Note[]
    const notes = partNotesForRole(document, partId, role)
    return notesForKeys(notes, notesContext.selectedKeys)
  }, [document, partId, role, notesContext.selectedKeys])

  useEffect(() => {
    notesSend({ type: 'openPart', partId })
  }, [partId, notesSend])

  useEffect(() => {
    if (!document) return
    const notes = partNotesForRole(document, partId, role)
    const valid = notesContext.selectedKeys.filter((k) => notes.some((n) => noteKey(n) === k))
    if (valid.length !== notesContext.selectedKeys.length) {
      notesSend({ type: 'syncSelectionKeys', keys: valid })
    }
  }, [document, partId, role, notesContext.selectedKeys, notesSend])

  useEffect(() => {
    notesSend({
      type: 'setStatus',
      message: documentContext.statusError ?? null,
    })
  }, [documentContext.statusError, notesSend])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return
      }
      if (!document) return

      const chromatic = event.altKey
      const largeStep = event.shiftKey

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selection.length === 0) return
        documentSend({
          type: 'edit',
          input: { type: 'deleteNotesOnPart', partId, selection },
        })
        event.preventDefault()
        return
      }

      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        if (selection.length === 0) return
        const direction = event.key === 'ArrowUp' ? 1 : -1
        documentSend({
          type: 'edit',
          input: {
            type: 'transposeNotesOnPart',
            partId,
            selection,
            mode: chromatic ? 'chromatic' : 'diatonic',
            direction,
          },
        })
        event.preventDefault()
        return
      }

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        if (selection.length === 0) return
        const delta = event.key === 'ArrowRight' ? 1 : -1
        if (largeStep) {
          documentSend({
            type: 'edit',
            input: { type: 'moveNotesOnPart', partId, selection, deltaTicks: delta },
          })
        } else {
          documentSend({
            type: 'edit',
            input: {
              type: 'resizeNotesOnPart',
              partId,
              selection,
              deltaDuration: delta,
            },
          })
        }
        event.preventDefault()
      }

      if ((event.ctrlKey || event.metaKey) && event.key === 'z') {
        documentSend({ type: 'undo' })
        event.preventDefault()
      }
      if (
        (event.ctrlKey || event.metaKey) &&
        (event.key === 'y' || (event.shiftKey && event.key === 'z'))
      ) {
        documentSend({ type: 'redo' })
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [document, documentSend, partId, selection])

  const handleSelectNote = (key: string, shift: boolean) => {
    if (!document) return
    if (shift && notesContext.selectedKeys.length > 0) {
      const notes = partNotesForRole(document, partId, role)
      const clicked = notes.find((n) => noteKey(n) === key)
      const anchor = notesForKeys(notes, notesContext.selectedKeys)[0]
      if (clicked && anchor) {
        const sameStart =
          clicked.bar === anchor.bar &&
          clicked.beat === anchor.beat &&
          clicked.sixteenth === anchor.sixteenth
        if (!sameStart) return
      }
    }
    notesSend({ type: 'selectNote', key, shift })
  }

  const insertNote = (note: Note) => {
    documentSend({ type: 'edit', input: { type: 'insertNoteOnPart', partId, note } })
  }

  return (
    <div className="editor-shell">
      <header className="editor-header editor-toolbar">
        <a
          href={editorHref}
          onClick={(e) => {
            e.preventDefault()
            navigateTo(appSend, { page: 'editor' })
          }}
        >
          ← Song editor
        </a>
        <h1>
          Notes · {title}
          {documentContext.dirty ? ' *' : ''}
        </h1>
        <div className="editor-row" role="toolbar" aria-label="Undo">
          <button
            type="button"
            className="btn-secondary"
            disabled={documentContext.undoStack.length === 0}
            onClick={() => documentSend({ type: 'undo' })}
          >
            Undo
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={documentContext.redoStack.length === 0}
            onClick={() => documentSend({ type: 'redo' })}
          >
            Redo
          </button>
        </div>
      </header>

      {!document ? (
        <p className="lede">Open a song in the editor first.</p>
      ) : (
        <>
          <section className="editor-section">
            <h2>Role</h2>
            <div className="editor-row role-picker">
              {INSTRUMENT_ROLES.map((r: InstrumentRole) => (
                <button
                  key={r}
                  type="button"
                  className={r === role ? 'tier-chip active' : 'tier-chip'}
                  onClick={() => notesSend({ type: 'selectRole', role: r })}
                >
                  {partRoleHasNotes(document, partId, r) ? '● ' : ''}
                  {r}
                </button>
              ))}
            </div>
          </section>

          <section className="editor-section">
            <h2>Duration</h2>
            <div className="editor-row">
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={notesContext.toolbarDuration === d ? 'tier-chip active' : 'tier-chip'}
                  onClick={() => notesSend({ type: 'setToolbarDuration', duration: d })}
                >
                  {d}
                </button>
              ))}
            </div>
          </section>

          <NotesPlaybackSection
            document={document}
            partId={partId}
            notesContext={notesContext}
            transportSnapshot={transportSnapshot}
            transportSend={transportSend}
            notesSend={notesSend}
          />

          <section className="editor-section">
            <h2>Piano roll</h2>
            <PianoRoll
              document={document}
              partId={partId}
              role={role}
              selectedKeys={notesContext.selectedKeys}
              toolbarDuration={notesContext.toolbarDuration}
              pianoDrag={notesContext.pianoDrag}
              notesSend={notesSend}
              onSelectNote={handleSelectNote}
              onInsertNote={insertNote}
              onSetCursor={(cursor) => {
                notesSend({ type: 'setCursor', cursor })
                notesSend({ type: 'setPlayRangeStart', position: cursor })
              }}
            />
            {notesContext.statusMessage ? (
              <p className="status-line error">{notesContext.statusMessage}</p>
            ) : null}
            {selection.length > 0 ? (
              <p className="status-line">
                {selection.length} selected
                {notesShareStart(selection)
                  ? ` · chord ${chordGroupInNotes(partNotesForRole(document, partId, role), role, notesShareStart(selection)!).length} notes`
                  : ''}
              </p>
            ) : (
              <p className="status-line">
                Cursor bar {notesContext.cursor.bar}.{notesContext.cursor.beat}.
                {notesContext.cursor.sixteenth}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
