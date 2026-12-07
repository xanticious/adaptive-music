import type { BarBeat } from './types'

export type EndingAuditionSeek = BarBeat & {
  tier: number
}

export function endingAuditionSeekAt(at: BarBeat, tier: number): EndingAuditionSeek {
  if (at.bar <= 1) {
    return { tier, bar: 1, beat: at.beat }
  }
  return { tier, bar: at.bar - 1, beat: at.beat }
}

export function formatEndingAuditionStatus(input: {
  tier: number
  fromBar: number
  at: BarBeat
  clipName: string
}): string {
  const tierLabel = `Tier ${input.tier}`
  return `${tierLabel} · from measure ${input.fromBar} · ending at ${input.at.bar}.${input.at.beat} · ${input.clipName}`
}
