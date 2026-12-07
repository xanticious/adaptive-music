import { useEffect, useMemo } from 'react'
import { INSTRUMENT_ROLES, type InstrumentRole } from '../audio/patterns'
import type { EngineState } from '../audio/AdaptiveEngine'
import type { AppMachineEvent } from '../machines/appMachine'
import { navigateTo } from '../machines/appMachine'
import type { DocumentMachineEvent } from '../machines/documentMachine'
import type { DocumentMachineContext } from '../machines/documentMachine'
import { sendNotesEditor } from '../machines/appActor'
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
import { NotesToolbar } from './notes/NotesToolbar'
import { PianoRoll } from './notes/PianoRoll'
import { Preview } from './notes/Preview'
import { Staff } from './notes/Staff'
import type { NotesEditorView } from '../machines/notesEditorMachine'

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
    sendNotesEditor({ type: 'openPart', partId })
  }, [partId])

  useEffect(() => {
    if (!document) return
    const notes = partNotesForRole(document, partId, role)
    const valid = notesContext.selectedKeys.filter((k) => notes.some((n) => noteKey(n) === k))
    if (valid.length !== notesContext.selectedKeys.length) {
      sendNotesEditor({ type: 'syncSelectionKeys', keys: valid })
    }
  }, [document, partId, role, notesContext.selectedKeys])

  useEffect(() => {
    const message = documentContext.statusError ?? null
    if (notesContext.statusMessage === message) return
    sendNotesEditor({ type: 'setStatus', message })
  }, [documentContext.statusError, notesContext.statusMessage])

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

  const view = notesContext.view
  const preview = notesContext.preview

  const views: { id: NotesEditorView; label: string; disabled?: boolean }[] = [
    { id: 'staff', label: 'Staff' },
    { id: 'pianoRoll', label: 'Piano roll' },
    { id: 'leadSheet', label: 'Lead sheet', disabled: true },
    { id: 'abc', label: 'ABC', disabled: true },
  ]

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
            <h2>View</h2>
            <div className="editor-row notes-view-row">
              {views.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={view === v.id && !preview ? 'tier-chip active' : 'tier-chip'}
                  disabled={v.disabled}
                  onClick={() => notesSend({ type: 'setView', view: v.id })}
                >
                  {v.label}
                </button>
              ))}
              <button
                type="button"
                className={preview ? 'tier-chip active' : 'tier-chip'}
                onClick={() => notesSend({ type: 'setPreview', enabled: !preview })}
              >
                Preview
              </button>
            </div>
          </section>

          {!preview ? (
            <section className="editor-section">
              <h2>Duration</h2>
              <NotesToolbar
                toolbarDuration={notesContext.toolbarDuration}
                dragEnabled={view === 'staff'}
                onSelectDuration={(duration) => notesSend({ type: 'setToolbarDuration', duration })}
              />
              {view !== 'staff' ? (
                <p className="staff-hint">Sixteenth counts — drag durations onto the staff view.</p>
              ) : null}
            </section>
          ) : null}

          <NotesPlaybackSection
            document={document}
            partId={partId}
            notesContext={notesContext}
            transportSnapshot={transportSnapshot}
            transportSend={transportSend}
            notesSend={notesSend}
          />

          <section className="editor-section">
            <h2>{preview ? 'Preview' : view === 'staff' ? 'Staff' : 'Piano roll'}</h2>
            {preview ? (
              <Preview document={document} partId={partId} />
            ) : view === 'staff' ? (
              <Staff
                document={document}
                partId={partId}
                role={role}
                selectedKeys={notesContext.selectedKeys}
                toolbarDuration={notesContext.toolbarDuration}
                staffDrag={notesContext.staffDrag}
                notesSend={notesSend}
                onSelectNote={handleSelectNote}
                onInsertNote={insertNote}
                onClearSpan={(startTick, spanDuration) => {
                  documentSend({
                    type: 'edit',
                    input: {
                      type: 'clearNotesSpanOnPart',
                      partId,
                      role,
                      startTick,
                      spanDuration,
                    },
                  })
                }}
                onNudgeNotes={(sel, deltaTicks, deltaMidi) => {
                  documentSend({
                    type: 'edit',
                    input: {
                      type: 'nudgeNotesOnPart',
                      partId,
                      selection: sel,
                      deltaTicks,
                      deltaMidi,
                    },
                  })
                }}
                onSetCursor={(cursor) => {
                  notesSend({ type: 'setCursor', cursor })
                  notesSend({ type: 'setPlayRangeStart', position: cursor })
                }}
              />
            ) : (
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
            )}
            {notesContext.statusMessage ? (
              <p className="status-line error">{notesContext.statusMessage}</p>
            ) : null}
            {!preview ? (
              selection.length > 0 ? (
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
              )
            ) : null}
          </section>
        </>
      )}
    </div>
  )
}
