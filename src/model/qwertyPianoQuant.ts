export type Quantization = 'half' | 'quarter' | 'eighth' | 'sixteenth'

export function quantUnitBeats(quant: Quantization): number {
  switch (quant) {
    case 'half':
      return 2
    case 'quarter':
      return 1
    case 'eighth':
      return 0.5
    case 'sixteenth':
      return 0.25
  }
}

export function quantGridSeconds(bpm: number, quant: Quantization): number {
  const beatSeconds = 60 / Math.max(1, bpm)
  return beatSeconds * quantUnitBeats(quant)
}

export function quantizeTimeToGrid(timeSec: number, gridSec: number): number {
  if (gridSec <= 0) return timeSec
  return Math.floor(timeSec / gridSec) * gridSec
}

export function nextGridBoundaryAfter(timeSec: number, gridSec: number): number {
  if (gridSec <= 0) return timeSec
  const next = Math.ceil(timeSec / gridSec) * gridSec
  if (next <= timeSec) return next + gridSec
  return next
}

export function quantizedNoteDurationSec(
  keyDownTimeSec: number,
  keyUpTimeSec: number,
  gridSec: number
): { startSec: number; durationSec: number } {
  if (gridSec <= 0) {
    return { startSec: keyDownTimeSec, durationSec: 0 }
  }
  const startSec = quantizeTimeToGrid(keyDownTimeSec, gridSec)
  let endSec = nextGridBoundaryAfter(keyUpTimeSec, gridSec)
  if (endSec <= startSec) endSec = startSec + gridSec
  return { startSec, durationSec: endSec - startSec }
}
