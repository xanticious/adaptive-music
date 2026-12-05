const TICKS_PER_QUARTER = 4

/** Sixteenth-note ticks in one bar for common time signatures. */
export function ticksPerBar(timeSignature: string): number {
  const [numStr, denStr] = timeSignature.split('/')
  const num = Number(numStr)
  const den = Number(denStr)
  if (!Number.isFinite(num) || !Number.isFinite(den) || num <= 0 || den <= 0) {
    return 16
  }
  if (den === 8) return num * 2
  if (den === 4) return num * TICKS_PER_QUARTER
  if (den === 2) return num * TICKS_PER_QUARTER * 2
  return num * TICKS_PER_QUARTER
}

export const TICKS_PER_BEAT = TICKS_PER_QUARTER

export function barBeatToTick(
  bar: number,
  beat: number,
  sixteenthInBeat = 0,
  barTicks = 16
): number {
  return (
    (bar - 1) * barTicks + (beat - 1) * TICKS_PER_BEAT + Math.max(0, sixteenthInBeat)
  )
}

export function beatsToTicks(beats: number): number {
  return Math.round(beats * TICKS_PER_BEAT)
}

export function tickToBarBeat(
  tickInLoop: number,
  loopTicks: number,
  barTicks: number
): { bar: number; beat: number; sixteenth: number; tickInBar: number } {
  const t = ((tickInLoop % loopTicks) + loopTicks) % loopTicks
  const tickInBar = t % barTicks
  const bar = Math.floor(t / barTicks) + 1
  const beat = Math.floor(tickInBar / TICKS_PER_BEAT) + 1
  const sixteenth = tickInBar % TICKS_PER_BEAT
  return { bar, beat, sixteenth, tickInBar }
}

export function formatBarBeatKey(bar: number, beat: number): string {
  return `${bar}.${beat}`
}