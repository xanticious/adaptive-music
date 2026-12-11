import { useEffect, useMemo, useRef } from 'react'
import { scoreVoicesForAdd, soundfontInstrumentName } from '../audio/instrumentNames'
import type { ScoreVoice } from '../audio/patterns'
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
  defaultRoleForLeadSheet,
  noteKey,
  notesForKeys,
  notesShareStart,
  partEditingRoles,
  partHasNotes,
  partLabel,
  partNotesForRole,
  partRoleHasNotes,
} from '../model'
import type { Note, SongDocument } from '../model/types'
import { NotesPlaybackSection } from './notes/NotesPlaybackSection'
import { NotesToolbar } from './notes/NotesToolbar'
import { LeadSheet } from './notes/LeadSheet'
import { PianoRoll } from './notes/PianoRoll'
import { Preview } from './notes/Preview'
import { AbcEditor } from './notes/AbcEditor'
import { PianoKeys } from './notes/PianoKeys'
import { Staff } from './notes/Staff'
import { buildAbcVoicesText } from '../model/abcEdit'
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

  const isTierPart = partId.startsWith('tier:')
  const instrumentOptions = useMemo((): ScoreVoice[] => {
    if (!document) return []
    if (isTierPart) return partEditingRoles(document, partId)
    return scoreVoicesForAdd()
  }, [document, partId, isTierPart])

  useEffect(() => {
    if (instrumentOptions.length === 0) return
    if (!instrumentOptions.includes(role)) {
      notesSend({ type: 'selectRole', role: instrumentOptions[0]! })
    }
  }, [instrumentOptions, role, notesSend])

  const useInstrumentSelect = !isTierPart || instrumentOptions.length > 16

  const notesViewRef = useRef(notesContext.view)
  useEffect(() => {
    const previousView = notesViewRef.current
    notesViewRef.current = notesContext.view
    if (!document || notesContext.view !== 'leadSheet' || previousView === 'leadSheet') return
    const anyNotes = partHasNotes(document, partId)
    const harmonyNotes = partRoleHasNotes(document, partId, 'harmony')
    const preferred = defaultRoleForLeadSheet(anyNotes, harmonyNotes, notesContext.role)
    if (preferred !== notesContext.role) notesSend({ type: 'selectRole', role: preferred })
  }, [document, notesContext.view, notesContext.role, partId, notesSend])

  useEffect(() => {
    if (!document || notesContext.view !== 'abc') return
    if (notesContext.abcDirty) return
    const text = buildAbcVoicesText(document, partId, role) ?? ''
    if (text === notesContext.abcVoicesText) return
    notesSend({ type: 'abcSyncFromDocument', text })
  }, [
    document,
    partId,
    role,
    notesContext.view,
    notesContext.abcDirty,
    notesContext.abcVoicesText,
    notesSend,
  ])

  useEffect(() => {
    if (!document || notesContext.view !== 'abc' || !notesContext.abcDirty) return
    const result = buildAbcVoicesText(document, partId, role)
    if (result === null) return
    notesSend({ type: 'setAbcHeaderStale', stale: notesContext.abcParseError !== null })
  }, [
    document?.name,
    document?.key,
    document?.timeSignature,
    notesContext.view,
    notesContext.abcDirty,
    notesContext.abcParseError,
    partId,
    role,
    notesSend,
    document,
  ])

  useEffect(() => {
    if (!document) return
    const notes = partNotesForRole(document, partId, role)
    const valid = notesContext.selectedKeys.filter((k) => notes.some((n) => noteKey(n) === k))
    if (valid.length !== notesContext.selectedKeys.length) {
      sendNotesEditor({ type: 'syncSelectionKeys', keys: valid })
    }
  }, [document, partId, role, notesContext.selectedKeys])

  useEffect(() => {
    if (!documentContext.statusError) return
    if (notesContext.statusMessage === documentContext.statusError) return
    sendNotesEditor({ type: 'setStatus', message: documentContext.statusError })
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
  }, [document, documentSend, notesContext, partId, role, selection])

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
    { id: 'leadSheet', label: 'Lead sheet' },
    { id: 'abc', label: 'ABC' },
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
            <h2>Instrument</h2>
            {isTierPart && instrumentOptions.length === 0 ? (
              <p className="staff-hint">
                No instruments on this tier yet. Add instruments under Instruments and Mix in the
                song editor, then return here to edit each voice.
              </p>
            ) : useInstrumentSelect ? (
              <label className="editor-field">
                <span>Soundfont instrument</span>
                <select
                  value={role}
                  onChange={(e) =>
                    notesSend({ type: 'selectRole', role: e.target.value as ScoreVoice })
                  }
                >
                  {instrumentOptions.map((r) => (
                    <option key={r} value={r}>
                      {partRoleHasNotes(document, partId, r) ? '● ' : ''}
                      {soundfontInstrumentName(r)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="editor-row role-picker">
                {instrumentOptions.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={r === role ? 'tier-chip active' : 'tier-chip'}
                    onClick={() => notesSend({ type: 'selectRole', role: r })}
                  >
                    {partRoleHasNotes(document, partId, r) ? '● ' : ''}
                    {soundfontInstrumentName(r)}
                  </button>
                ))}
              </div>
            )}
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

          <PianoKeys
            document={document}
            partId={partId}
            role={role}
            notesContext={notesContext}
            preview={preview}
            notesSend={notesSend}
            documentSend={documentSend}
            transportSend={transportSend}
            auditionTempo={
              partId.startsWith('tier:')
                ? transportSnapshot.auditionTempo
                : transportSnapshot.songTempo
            }
          />

          <section className="editor-section">
            <h2>
              {preview
                ? 'Preview'
                : view === 'staff'
                  ? 'Staff'
                  : view === 'leadSheet'
                    ? 'Lead sheet'
                    : view === 'abc'
                      ? 'ABC'
                      : 'Piano roll'}
            </h2>
            {preview ? (
              <Preview document={document} partId={partId} />
            ) : view === 'leadSheet' ? (
              <LeadSheet
                document={document}
                partId={partId}
                role={role}
                columnWidth={notesContext.leadSheetColumnWidth}
                selectedCell={notesContext.leadSheetSelectedCell}
                modalDraft={notesContext.leadSheetModal}
                clipboard={notesContext.leadSheetClipboard}
                notesSend={notesSend}
                onReplaceCell={(startTick, spanDuration, midis) => {
                  documentSend({
                    type: 'edit',
                    input: {
                      type: 'replaceRoleNotesInSpanOnPart',
                      partId,
                      role,
                      startTick,
                      spanDuration,
                      midis,
                    },
                  })
                }}
              />
            ) : view === 'abc' ? (
              <AbcEditor
                document={document}
                partId={partId}
                role={role}
                notesContext={notesContext}
                notesSend={notesSend}
                documentSend={documentSend}
              />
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
