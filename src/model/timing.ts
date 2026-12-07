import { barBeatToTick, ticksPerBar } from '../audio/songTiming'

export function noteStartTick(
  note: { bar: number; beat: number; sixteenth: number },
  timeSignature: string
): number {
  const barTicks = ticksPerBar(timeSignature)
  return barBeatToTick(note.bar, note.beat, note.sixteenth, barTicks)
}

export function tierContainerTicks(timeSignature: string, loopLengthBars: number): number {
  return ticksPerBar(timeSignature) * Math.max(1, loopLengthBars)
}

export function clipContainerTicks(_timeSignature: string, lengthBeats: number): number {
  return lengthBeats * 4
}

export function beatsPerBar(timeSignature: string): number {
  const barTicks = ticksPerBar(timeSignature)
  return barTicks / 4
}
