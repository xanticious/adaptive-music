export type BeatPlaybackTransition = {
  nextPlaying: Set<string>
  start: string[]
  stop: string[]
}

export function beatPlaybackTransition(
  playing: ReadonlySet<string>,
  held: ReadonlySet<string>,
  released: ReadonlySet<string>,
  engaged: ReadonlySet<string>
): BeatPlaybackTransition {
  const all = new Set([...playing, ...held, ...released, ...engaged])
  const nextPlaying = new Set<string>()
  const start: string[] = []
  const stop: string[] = []
  for (const keyId of all) {
    const wasPlaying = playing.has(keyId)
    const shouldPlay = (wasPlaying && !released.has(keyId)) || held.has(keyId) || engaged.has(keyId)
    if (shouldPlay) nextPlaying.add(keyId)
    if (shouldPlay && !wasPlaying) start.push(keyId)
    if (!shouldPlay && wasPlaying) stop.push(keyId)
  }
  return { nextPlaying, start, stop }
}

export function pruneReleased(released: Set<string>, nextPlaying: Set<string>): void {
  for (const keyId of released) {
    if (!nextPlaying.has(keyId)) released.delete(keyId)
  }
}
