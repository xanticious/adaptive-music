import { barBeatToTick, ticksPerBar } from '../audio/songTiming'

export interface TimingFields {
  bar: number
  beat: number
  sixteenth: number
  duration: number
}

function startTick(note: TimingFields, timeSignature: string): number {
  const barTicks = ticksPerBar(timeSignature)
  return barBeatToTick(note.bar, note.beat, note.sixteenth, barTicks)
}

export function noteStartsBeforeContainer(
  note: TimingFields,
  containerTicks: number,
  timeSignature: string
): boolean {
  return startTick(note, timeSignature) < containerTicks
}

export function tierNotesAfterMeterWipe<T extends TimingFields>(_notes: readonly T[]): T[] {
  return []
}

export function trimNotesInContainer<T extends TimingFields>(
  notes: T[],
  containerTicks: number,
  timeSignature: string
): T[] {
  const kept: T[] = []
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
