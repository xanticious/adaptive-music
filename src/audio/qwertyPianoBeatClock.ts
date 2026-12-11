export function nextGridBoundary(now: number, gridSec: number, phaseOrigin: number): number {
  if (gridSec <= 0) return now
  const elapsed = now - phaseOrigin
  if (elapsed <= 0) return phaseOrigin + gridSec
  const step = Math.floor(elapsed / gridSec) + 1
  return phaseOrigin + step * gridSec
}

export type QwertyBeatClock = {
  stop: () => void
  resetPhase: (phaseOrigin: number) => void
}

export function startQwertyBeatClock(
  gridSec: number,
  phaseOrigin: number,
  nowSec: () => number,
  onBeat: (audioTime: number) => void
): QwertyBeatClock {
  let stopped = false
  let phase = phaseOrigin
  let timeout: ReturnType<typeof setTimeout> | undefined

  const arm = () => {
    if (stopped) return
    const now = nowSec()
    const at = nextGridBoundary(now, gridSec, phase)
    const delayMs = Math.max(0, (at - now) * 1000)
    timeout = setTimeout(() => {
      if (stopped) return
      onBeat(nowSec())
      arm()
    }, delayMs)
  }

  arm()

  return {
    stop: () => {
      stopped = true
      if (timeout !== undefined) clearTimeout(timeout)
    },
    resetPhase: (nextOrigin: number) => {
      phase = nextOrigin
      if (timeout !== undefined) clearTimeout(timeout)
      arm()
    },
  }
}
