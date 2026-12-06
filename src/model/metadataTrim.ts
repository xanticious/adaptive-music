import { noteStartTick } from './timing'
import type { Note } from './types'

export function trimNotesInContainer(
  notes: Note[],
  containerTicks: number,
  timeSignature: string
): Note[] {
  const kept: Note[] = []
  for (const note of notes) {
    const start = noteStartTick(note, timeSignature)
    if (start >= containerTicks) continue
    const end = start + note.duration
    if (end <= containerTicks) {
      kept.push(note)
      continue
    }
    const newDur = containerTicks - start
    if (newDur >= 1) kept.push({ ...note, duration: newDur })
  }
  return kept
}