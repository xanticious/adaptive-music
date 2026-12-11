import { accidentalForMidi } from '../../model/staffDisplay'

const TREBLE_LINES = [64, 67, 71, 74, 77]
const BASS_LINES = [43, 47, 50, 53, 57]
const CELL_H = 7
const PAD = 12
const STAFF_GAP = 56

type ChordGrandStaffProps = {
  keyLabel: string
  midis: readonly number[]
  selectedMidi: number | null
  onSelectMidi: (midi: number) => void
}

function yOnTreble(midi: number): number {
  const ref = 71
  return PAD + (ref - midi) * CELL_H
}

function yOnBass(midi: number): number {
  const ref = 50
  return PAD + STAFF_GAP + (ref - midi) * CELL_H
}

export function ChordGrandStaff({
  keyLabel,
  midis,
  selectedMidi,
  onSelectMidi,
}: ChordGrandStaffProps) {
  const treble = midis.filter((m) => m >= 60)
  const bass = midis.filter((m) => m < 60)
  const width = 120
  const height = PAD * 2 + STAFF_GAP + 5 * CELL_H + 24
  const xNote = width / 2

  const renderNote = (midi: number, y: number) => {
    const active = selectedMidi === midi
    const acc = accidentalForMidi(keyLabel, midi)
    return (
      <g
        key={midi}
        className={active ? 'staff-note active' : 'staff-note'}
        onClick={() => onSelectMidi(midi)}
        style={{ cursor: 'pointer' }}
      >
        {acc ? (
          <text x={xNote - 12} y={y + 4} className="staff-accidental">
            {acc}
          </text>
        ) : null}
        <ellipse cx={xNote} cy={y} rx={5} ry={4} className="staff-note-head" />
        <line x1={xNote + 5} y1={y} x2={xNote + 5} y2={y - 22} className="staff-stem" />
      </g>
    )
  }

  return (
    <svg
      className="staff-svg chord-grand-staff"
      width={width}
      height={height}
      role="img"
      aria-label="Chord voicing"
    >
      <text x={4} y={PAD + 4} className="staff-clef">
        𝄞
      </text>
      {TREBLE_LINES.map((midi) => (
        <line
          key={`t-${midi}`}
          x1={28}
          y1={yOnTreble(midi)}
          x2={width - 4}
          y2={yOnTreble(midi)}
          className="staff-line"
        />
      ))}
      {treble.map((m) => renderNote(m, yOnTreble(m)))}

      <text x={4} y={PAD + STAFF_GAP + 4} className="staff-clef">
        𝄢
      </text>
      {BASS_LINES.map((midi) => (
        <line
          key={`b-${midi}`}
          x1={28}
          y1={yOnBass(midi)}
          x2={width - 4}
          y2={yOnBass(midi)}
          className="staff-line"
        />
      ))}
      {bass.map((m) => renderNote(m, yOnBass(m)))}
      {treble.length === 0 && bass.length === 0 ? (
        <text x={32} y={height / 2} className="staff-key-label">
          No notes
        </text>
      ) : null}
    </svg>
  )
}
