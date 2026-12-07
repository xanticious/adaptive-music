import type { EngineState } from '../audio/AdaptiveEngine'
import { getSongById } from '../audio/songs'
import { formatEndingAuditionStatus } from '../model/endingAudition'
import { formatPlayheadStatus } from './playheadStatus'

export function formatSongEditorPlayheadStatus(s: EngineState): string {
  if (s.playbackMode === 'endingAudition' && s.endingAudition) {
    return formatEndingAuditionStatus(s.endingAudition)
  }

  const song = getSongById(s.songId)
  const tierName = song?.compiled.tiers[s.tier - 1]?.name ?? `Tier ${s.tier}`

  if (!s.playing) {
    if (!s.ready) return 'Idle — press Start to hear the score'
    const desc = s.songDescription ? ` — ${s.songDescription}` : ''
    return `Stopped — ${s.songName}${desc} · ${tierName}`
  }

  const barBeat = `bar ${s.bar}.${s.beat}`
  const core = `${s.songName} · ${tierName} — ${barBeat}`

  if (s.ending) {
    return `${core} — ending`
  }

  if (s.interlude && s.interludeTargetTier !== null) {
    const clip = s.interludeClipName ? ` (${s.interludeClipName})` : ''
    return `${core} — transition → Tier ${s.interludeTargetTier}${clip}`
  }

  return core
}

export { formatPlayheadStatus }
