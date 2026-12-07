interface SlotBarBeat {
  bar: number
  beat: number
}

export interface InterludeSlotRow {
  fromTier: number
  toTier: number
  at?: SlotBarBeat
}

export interface EndingSlotRow {
  tier?: number
  at: SlotBarBeat
}

export function interludeSlotKey(from: number, to: number, at?: SlotBarBeat): string {
  if (at) return `${from}->${to}@${at.bar}.${at.beat}`
  return `${from}->${to}`
}

export function endingSlotKey(tier: number | undefined, at: SlotBarBeat): string {
  if (tier === undefined) return `*@${at.bar}.${at.beat}`
  return `${tier}@${at.bar}.${at.beat}`
}

export function interludeSlotTaken(
  rows: readonly InterludeSlotRow[],
  candidate: InterludeSlotRow
): boolean {
  const slot = interludeSlotKey(candidate.fromTier, candidate.toTier, candidate.at)
  for (const row of rows) {
    if (interludeSlotKey(row.fromTier, row.toTier, row.at) === slot) return true
  }
  return false
}

export function endingSlotTaken(rows: readonly EndingSlotRow[], candidate: EndingSlotRow): boolean {
  const slot = endingSlotKey(candidate.tier, candidate.at)
  for (const row of rows) {
    if (endingSlotKey(row.tier, row.at) === slot) return true
  }
  return false
}
