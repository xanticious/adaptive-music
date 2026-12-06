import { barBeatToTick, ticksPerBar } from '../audio/songTiming'
import type { Note } from './types'

function startTick(note: Note, timeSignature: string): number {
  const barTicks = ticksPerBar(timeSignature)
  return barBeatToTick(note.bar, note.beat, note.sixteenth, barTicks)
}

export function trimNotesInContainer(
  notes: Note[],
  containerTicks: number,
  timeSignature: string
): Note[] {
  const kept: Note[] = []
  for (const note of notes) {
    const tick = startTick(note, timeSignature)
    if (tick >= containerTicks) continue
    const end = tick + note.duration
    if (end <= containerTicks) {
      kept.push(note)
      continue
    }
    const newDur = containerTicks - tick
    if (newDur >= 1) kept.push({ ...note, duration: newDur })
  }
  return kept
}

export function tierNotesAfterMeterWipe(_notes: readonly Note[]): Note[] {
  return []
}