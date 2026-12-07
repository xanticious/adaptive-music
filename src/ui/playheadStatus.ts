import type { EngineState } from '../audio/AdaptiveEngine'
import { getSongById } from '../audio/songs'

export function formatPlayheadStatus(s: EngineState): string {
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
    return `${core} — transition → Tier ${s.interludeTargetTier}`
  }

  return core
}

export function formatTransportHint(s: EngineState): string {
  if (!s.playing) {
    const sf = s.soundfontStatus
    return s.ready ? `Transport stopped · ${sf}` : 'Audio context not started'
  }
  return `Tier ${s.tier}/${s.maxTier} · ${s.tempo} BPM · ${s.soundfontStatus}`
}
