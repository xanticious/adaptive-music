import type { EngineState } from '../audio/AdaptiveEngine'
import type { Mood } from '../audio/types'

export function formatMoodLabel(mood: Mood): string {
  return mood.replace(/\s*·\s*/g, ' – ')
}

export function formatPlayheadStatus(s: EngineState): string {
  if (!s.playing) {
    if (!s.ready) return 'Idle — press Start to hear the score'
    return `Stopped — ${formatMoodLabel(s.mood)}`
  }

  const barBeat = `bar ${s.bar}.${s.beat}`
  const core = `${formatMoodLabel(s.mood)} — ${barBeat}`

  if (s.interlude && s.interludeTarget) {
    return `${core} — interlude to ${formatMoodLabel(s.interludeTarget)}`
  }

  if (s.pendingMood && s.pendingMood !== s.mood) {
    return `${core} — next: ${formatMoodLabel(s.pendingMood)}`
  }

  return core
}

export function formatTransportHint(s: EngineState): string {
  if (!s.playing) {
    return s.ready ? 'Transport stopped' : 'Audio context not started'
  }
  return `Layer ${s.layers} · ${s.tempo} BPM`
}