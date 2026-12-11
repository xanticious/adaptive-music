import { useRef } from 'react'
import type { ScoreVoice } from '../../audio/patterns'
import type { LeadSheetClipboard, NotesEditorMachineEvent } from '../../machines/notesEditorMachine'
import type { LeadSheetColumnWidth } from '../../model/leadSheet'
import {
  beatLabelForCell,
  cellStartTick,
  leadSheetBarTicks,
  leadSheetCellAt,
  leadSheetCellCount,
  voicingMidisFromCell,
} from '../../model'
import {
  defaultChordDraft,
  draftFromMidis,
  type LeadSheetChordDraft,
} from '../../model/leadSheetChordEdit'
import { parsePartRef, partContainerTicks } from '../../model/partResolve'
import { partNotesForRole } from '../../model/partNotesEdit'
import type { SongDocument } from '../../model/types'
import { LeadSheetChordModal } from './LeadSheetChordModal'

const CELL_PX = 52

type LeadSheetProps = {
  document: SongDocument
  partId: string
  role: ScoreVoice
  columnWidth: LeadSheetColumnWidth
  selectedCell: number | null
  modalDraft: LeadSheetChordDraft | null
  clipboard: LeadSheetClipboard | null
  notesSend: (event: NotesEditorMachineEvent) => void
  onReplaceCell: (startTick: number, spanDuration: number, midis: number[]) => void
}

export function LeadSheet({
  document,
  partId,
  role,
  columnWidth,
  selectedCell,
  modalDraft,
  clipboard,
  notesSend,
  onReplaceCell,
}: LeadSheetProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const ref = parsePartRef(partId)
  const containerTicks = ref ? partContainerTicks(document, ref) : null
  const roleNotes = partNotesForRole(document, partId, role)
  const barTicks = leadSheetBarTicks(document.timeSignature)

  if (!containerTicks) {
    return <p className="lede">Unknown part.</p>
  }

  const cellCount = leadSheetCellCount(containerTicks, columnWidth)
  const gridWidth = cellCount * CELL_PX + 8

  const openCell = (startTick: number) => {
    const cell = leadSheetCellAt(
      document.key,
      roleNotes,
      startTick,
      columnWidth,
      document.timeSignature
    )
    const midis = cell.kind === 'symbol' ? voicingMidisFromCell(cell) : ([] as number[])
    const draft =
      midis.length > 0
        ? draftFromMidis(document.key, startTick, midis)
        : defaultChordDraft(startTick)
    notesSend({ type: 'openLeadSheetModal', draft })
  }

  const copyCell = (startTick: number) => {
    const cell = leadSheetCellAt(
      document.key,
      roleNotes,
      startTick,
      columnWidth,
      document.timeSignature
    )
    if (cell.kind !== 'symbol') return
    notesSend({
      type: 'setLeadSheetClipboard',
      clipboard: { duration: cell.duration, midis: [...cell.midis] },
    })
    notesSend({ type: 'selectLeadSheetCell', startTick })
  }

  const pasteCell = (startTick: number) => {
    if (!clipboard) return
    onReplaceCell(startTick, clipboard.duration, clipboard.midis)
    notesSend({ type: 'selectLeadSheetCell', startTick })
  }

  return (
    <div className="lead-sheet">
      <div className="editor-row lead-sheet-controls">
        <span className="lead-sheet-label">Column</span>
        {([1, 2, 4] as const).map((w) => (
          <button
            key={w}
            type="button"
            className={columnWidth === w ? 'tier-chip active' : 'tier-chip'}
            onClick={() => notesSend({ type: 'setLeadSheetColumnWidth', width: w })}
          >
            {w === 4 ? '¼' : w === 2 ? '⅛' : '16th'}
          </button>
        ))}
        <button
          type="button"
          className="btn-secondary"
          disabled={selectedCell === null}
          onClick={() => selectedCell !== null && copyCell(selectedCell)}
        >
          Copy chord
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={!clipboard}
          onClick={() => {
            const target = selectedCell ?? 0
            pasteCell(target)
          }}
        >
          Paste
        </button>
      </div>

      <div ref={scrollRef} className="lead-sheet-scroll">
        <div className="lead-sheet-grid" style={{ width: gridWidth }}>
          <div className="lead-sheet-row lead-sheet-chords">
            {Array.from({ length: cellCount }, (_, index) => {
              const start = cellStartTick(index, columnWidth)
              const cell = leadSheetCellAt(
                document.key,
                roleNotes,
                start,
                columnWidth,
                document.timeSignature
              )
              const active = selectedCell === start || modalDraft?.cellStartTick === start
              const tickInBar = start % barTicks
              const barBoundary = tickInBar === 0
              let content = ''
              if (cell.kind === 'symbol') content = cell.symbol
              else if (cell.kind === 'ambiguous') content = '·'
              return (
                <button
                  key={start}
                  type="button"
                  className={active ? 'lead-sheet-cell lead-sheet-cell-active' : 'lead-sheet-cell'}
                  style={{ width: CELL_PX }}
                  onClick={() => openCell(start)}
                  onDoubleClick={() => copyCell(start)}
                >
                  {barBoundary ? <span className="lead-sheet-bar-mark" /> : null}
                  <span className="lead-sheet-symbol">{content}</span>
                </button>
              )
            })}
          </div>
          <div className="lead-sheet-row lead-sheet-beats">
            {Array.from({ length: cellCount }, (_, index) => {
              const start = cellStartTick(index, columnWidth)
              const label = beatLabelForCell(start, barTicks)
              return (
                <div key={start} className="lead-sheet-beat" style={{ width: CELL_PX }}>
                  {label}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <p className="staff-hint">Click a column to edit its chord. Double-click a symbol to copy.</p>

      {modalDraft ? (
        <LeadSheetChordModal
          document={document}
          draft={modalDraft}
          notesSend={notesSend}
          onClose={() => notesSend({ type: 'closeLeadSheetModal' })}
          onApply={(midis) => onReplaceCell(modalDraft.cellStartTick, columnWidth, midis)}
        />
      ) : null}
    </div>
  )
}
