import { useCallback, useEffect, useRef } from 'react'
import type { ScoreVoice } from '../../audio/patterns'
import type { DocumentMachineEvent } from '../../machines/documentMachine'
import type {
  NotesEditorMachineContext,
  NotesEditorMachineEvent,
} from '../../machines/notesEditorMachine'
import {
  applyAbcVoicesTextOnPart,
  buildAbcHeaderText,
  buildAbcVoicesText,
} from '../../model/abcEdit'
import type { SongDocument } from '../../model/types'
import { Staff } from './Staff'

type AbcEditorProps = {
  document: SongDocument
  partId: string
  role: ScoreVoice
  notesContext: NotesEditorMachineContext
  notesSend: (event: NotesEditorMachineEvent) => void
  documentSend: (event: DocumentMachineEvent) => void
}

const PARSE_DEBOUNCE_MS = 400

export function AbcEditor({
  document,
  partId,
  role,
  notesContext,
  notesSend,
  documentSend,
}: AbcEditorProps) {
  const header = buildAbcHeaderText(document, partId)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const tryApply = useCallback(
    (voicesText: string) => {
      const result = applyAbcVoicesTextOnPart(document, partId, role, voicesText)
      if (result.ok === false) {
        notesSend({
          type: 'setAbcParseError',
          error: result.parseError ?? { line: 1, message: result.error },
        })
        return
      }
      notesSend({ type: 'setAbcParseError', error: null })
      documentSend({
        type: 'edit',
        input: {
          type: 'applyAbcVoicesOnPart',
          partId,
          role,
          voicesText,
        },
      })
      const synced = buildAbcVoicesText(result.document, partId, role) ?? ''
      notesSend({ type: 'abcSyncFromDocument', text: synced })
    },
    [document, documentSend, notesSend, partId, role]
  )

  const scheduleParse = useCallback(
    (voicesText: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        tryApply(voicesText)
      }, PARSE_DEBOUNCE_MS)
    },
    [tryApply]
  )

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const handleBlur = () => {
    if (!notesContext.abcDirty) return
    if (debounceRef.current) clearTimeout(debounceRef.current)
    tryApply(notesContext.abcVoicesText)
  }

  const handleChange = (text: string) => {
    notesSend({ type: 'setAbcVoicesText', text })
    scheduleParse(text)
  }

  return (
    <div className="abc-editor">
      <pre className="abc-header" aria-label="ABC header">
        {header}
      </pre>
      {notesContext.abcHeaderStale ? (
        <p className="status-line">Song metadata changed — fix ABC errors to refresh the header.</p>
      ) : null}
      <label className="abc-voices-label" htmlFor="abc-voices">
        Voices
      </label>
      <textarea
        id="abc-voices"
        className="abc-voices"
        rows={8}
        spellCheck={false}
        value={notesContext.abcVoicesText}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        aria-invalid={notesContext.abcParseError !== null}
        aria-describedby={notesContext.abcParseError ? 'abc-parse-error' : undefined}
      />
      {notesContext.abcParseError ? (
        <p id="abc-parse-error" className="status-line error">
          Line {notesContext.abcParseError.line}: {notesContext.abcParseError.message}
        </p>
      ) : null}
      <Staff
        document={document}
        partId={partId}
        role={role}
        selectedKeys={notesContext.selectedKeys}
        toolbarDuration={notesContext.toolbarDuration}
        staffDrag={null}
        readOnly
        notesSend={notesSend}
        onSelectNote={() => {}}
        onInsertNote={() => {}}
        onClearSpan={() => {}}
        onNudgeNotes={() => {}}
        onSetCursor={() => {}}
      />
    </div>
  )
}
