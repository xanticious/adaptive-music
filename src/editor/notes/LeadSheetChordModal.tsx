import type { NotesEditorMachineEvent } from '../../machines/notesEditorMachine'
import {
  CLOSE_OCTAVE_RANGES,
  SPREAD_OCTAVE_RANGES,
  overOptionsForDraft,
  patchLeadSheetChordDraft,
  shiftDraftMidi,
  symbolPreviewFromDraft,
  type ChordAccidental,
  type ChordLetter,
  type ChordQualityUi,
  type LeadSheetChordDraft,
  type SpreadAnchor,
} from '../../model/leadSheetChordEdit'
import type { SongDocument } from '../../model/types'
import { ChordGrandStaff } from './ChordGrandStaff'

const LETTERS: ChordLetter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const ACCIDENTALS: { id: ChordAccidental; label: string }[] = [
  { id: 'flat', label: '♭' },
  { id: 'natural', label: '♮' },
  { id: 'sharp', label: '♯' },
]
const QUALITIES: { id: ChordQualityUi; label: string }[] = [
  { id: 'major', label: 'Major' },
  { id: 'minor', label: 'Minor' },
  { id: 'maj7', label: 'Maj7' },
  { id: 'dim', label: 'Dim' },
]
const EXTENSIONS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

type LeadSheetChordModalProps = {
  document: SongDocument
  draft: LeadSheetChordDraft
  notesSend: (event: NotesEditorMachineEvent) => void
  onApply: (midis: number[]) => void
  onClose: () => void
}

export function LeadSheetChordModal({
  document,
  draft,
  notesSend,
  onApply,
  onClose,
}: LeadSheetChordModalProps) {
  const keyLabel = document.key
  const symbol = symbolPreviewFromDraft(keyLabel, draft)
  const overOptions = overOptionsForDraft(keyLabel, draft)

  const setDraft = (partial: Partial<LeadSheetChordDraft>) => {
    notesSend({
      type: 'setLeadSheetModal',
      draft: patchLeadSheetChordDraft(keyLabel, draft, partial),
    })
  }

  const patch = (partial: Partial<LeadSheetChordDraft>) => {
    if (partial.selectedMidi !== undefined && Object.keys(partial).length === 1) {
      notesSend({ type: 'setLeadSheetModal', draft: { ...draft, ...partial } })
      return
    }
    setDraft(partial)
  }

  const toggleExtension = (ext: number) => {
    const set = new Set(draft.extensions)
    if (set.has(ext)) set.delete(ext)
    else set.add(ext)
    setDraft({ extensions: [...set].sort((a, b) => a - b) })
  }

  const octaveRanges =
    draft.voicingLayout === 'triadSpread' ? SPREAD_OCTAVE_RANGES : CLOSE_OCTAVE_RANGES

  const shiftSelected = (direction: -1 | 1) => {
    if (draft.selectedMidi === null) return
    notesSend({
      type: 'setLeadSheetModal',
      draft: shiftDraftMidi(draft, draft.selectedMidi, direction),
    })
  }

  return (
    <div
      className="editor-dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="editor-dialog lead-sheet-chord-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-sheet-chord-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            shiftSelected(1)
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            shiftSelected(-1)
          }
        }}
      >
        <h2 id="lead-sheet-chord-title">Chord</h2>
        <p className="status-line">Current: {symbol || '—'}</p>

        <label className="lead-sheet-field">
          Symbol
          <input
            type="text"
            className="lead-sheet-text-input"
            value={draft.textInput}
            onChange={(e) => patch({ textInput: e.target.value })}
            onBlur={() => setDraft({ textInput: draft.textInput })}
          />
        </label>

        <fieldset className="lead-sheet-fieldset">
          <legend>Root</legend>
          <div className="lead-sheet-radio-row">
            {LETTERS.map((letter) => (
              <label key={letter} className="lead-sheet-radio">
                <input
                  type="radio"
                  name="chord-letter"
                  checked={draft.letter === letter}
                  onChange={() => setDraft({ letter })}
                />
                {letter}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="lead-sheet-fieldset">
          <legend>Accidental</legend>
          <div className="lead-sheet-radio-row">
            {ACCIDENTALS.map((a) => (
              <label key={a.id} className="lead-sheet-radio">
                <input
                  type="radio"
                  name="chord-acc"
                  checked={draft.accidental === a.id}
                  onChange={() => setDraft({ accidental: a.id })}
                />
                {a.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="lead-sheet-fieldset">
          <legend>Quality</legend>
          <div className="lead-sheet-radio-row">
            {QUALITIES.map((q) => (
              <label key={q.id} className="lead-sheet-radio">
                <input
                  type="radio"
                  name="chord-quality"
                  checked={draft.quality === q.id}
                  onChange={() => setDraft({ quality: q.id })}
                />
                {q.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="lead-sheet-fieldset">
          <legend>Add (semitones from root)</legend>
          <div className="lead-sheet-check-row">
            {EXTENSIONS.map((ext) => (
              <label key={ext} className="lead-sheet-check">
                <input
                  type="checkbox"
                  checked={draft.extensions.includes(ext)}
                  onChange={() => toggleExtension(ext)}
                />
                {ext}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="lead-sheet-fieldset">
          <legend>Over</legend>
          <div className="lead-sheet-radio-row">
            <label className="lead-sheet-radio">
              <input
                type="radio"
                name="chord-over"
                checked={draft.overPc === null}
                onChange={() => setDraft({ overPc: null })}
              />
              —
            </label>
            {overOptions.map((o) => (
              <label key={o.pc} className="lead-sheet-radio">
                <input
                  type="radio"
                  name="chord-over"
                  checked={draft.overPc === o.pc}
                  onChange={() => setDraft({ overPc: o.pc })}
                />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="lead-sheet-fieldset">
          <legend>Voicing preset</legend>
          <div className="lead-sheet-voicing-presets">
            <div className="lead-sheet-preset-block">
              <span className="lead-sheet-preset-label">Triad close</span>
              <div className="lead-sheet-radio-row">
                {([1, 2, 3] as const).map((inv) => (
                  <label key={inv} className="lead-sheet-radio">
                    <input
                      type="radio"
                      name="voicing-preset"
                      checked={
                        draft.voicingLayout === 'triadClose' && draft.voicingInversion === inv
                      }
                      onChange={() =>
                        setDraft({ voicingLayout: 'triadClose', voicingInversion: inv })
                      }
                    />
                    Inv {inv}
                  </label>
                ))}
              </div>
            </div>
            <div className="lead-sheet-preset-block">
              <span className="lead-sheet-preset-label">Triad spread</span>
              <div className="lead-sheet-radio-row">
                {(
                  [
                    ['root', 'Root'],
                    ['second', '2nd'],
                    ['third', '3rd'],
                  ] as const
                ).map(([id, label]) => (
                  <label key={id} className="lead-sheet-radio">
                    <input
                      type="radio"
                      name="spread-anchor"
                      checked={draft.voicingLayout === 'triadSpread' && draft.spreadAnchor === id}
                      onChange={() =>
                        setDraft({
                          voicingLayout: 'triadSpread',
                          spreadAnchor: id as SpreadAnchor,
                        })
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
            <div className="lead-sheet-preset-block">
              <span className="lead-sheet-preset-label">Tetrachord close</span>
              <div className="lead-sheet-radio-row">
                {([1, 2, 3] as const).map((inv) => (
                  <label key={inv} className="lead-sheet-radio">
                    <input
                      type="radio"
                      name="voicing-preset"
                      checked={
                        draft.voicingLayout === 'tetraClose' && draft.voicingInversion === inv
                      }
                      onChange={() =>
                        setDraft({ voicingLayout: 'tetraClose', voicingInversion: inv })
                      }
                    />
                    Inv {inv}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="lead-sheet-radio-row">
            {octaveRanges.map((r) => (
              <label key={r.id} className="lead-sheet-radio">
                <input
                  type="radio"
                  name="octave-range"
                  checked={draft.octaveRangeId === r.id}
                  onChange={() => setDraft({ octaveRangeId: r.id })}
                />
                {r.id}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="lead-sheet-modal-staff">
          <ChordGrandStaff
            keyLabel={keyLabel}
            midis={draft.midis}
            selectedMidi={draft.selectedMidi}
            onSelectMidi={(midi) => patch({ selectedMidi: midi })}
          />
          <div className="lead-sheet-octave-btns">
            <button type="button" className="btn-secondary" onClick={() => shiftSelected(1)}>
              ↑ Octave
            </button>
            <button type="button" className="btn-secondary" onClick={() => shiftSelected(-1)}>
              ↓ Octave
            </button>
          </div>
        </div>

        <div className="editor-dialog-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onApply(draft.midis)
              onClose()
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  )
}
