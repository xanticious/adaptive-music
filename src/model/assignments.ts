import { newAssignmentId } from './ids'
import type { BarBeat, EditResult, InterludeAssignment, SongDocument } from './types'

function interludeSlotKey(from: number, to: number, at?: BarBeat): string {
  return at ? `${from}->${to}@${at.bar}.${at.beat}` : `${from}->${to}`
}

function endingSlotKey(tier: number | undefined, at: BarBeat): string {
  return tier === undefined ? `*@${at.bar}.${at.beat}` : `${tier}@${at.bar}.${at.beat}`
}

export function addInterludeAssignment(
  doc: SongDocument,
  row: Omit<InterludeAssignment, 'id'>
): EditResult {
  if (row.fromTier === row.toTier) {
    return { ok: false, document: doc, error: 'Origin and target must differ' }
  }
  if (!doc.interludes[row.interludeId]) {
    return { ok: false, document: doc, error: 'Unknown interlude clip' }
  }
  const slot = interludeSlotKey(row.fromTier, row.toTier, row.at)
  const duplicate = doc.transitions.some(
    (t) => interludeSlotKey(t.fromTier, t.toTier, t.at) === slot
  )
  if (duplicate) {
    return { ok: false, document: doc, error: 'Slot already assigned' }
  }
  return {
    ok: true,
    document: {
      ...doc,
      transitions: [...doc.transitions, { ...row, id: newAssignmentId() }],
    },
  }
}

export function addEndingAssignment(
  doc: SongDocument,
  row: Omit<SongDocument['endingAssignments'][0], 'id'>
): EditResult {
  if (!doc.endings[row.endingId]) {
    return { ok: false, document: doc, error: 'Unknown ending clip' }
  }
  const slot = endingSlotKey(row.tier, row.at)
  const duplicate = doc.endingAssignments.some(
    (t) => endingSlotKey(t.tier, t.at) === slot
  )
  if (duplicate) {
    return { ok: false, document: doc, error: 'Slot already assigned' }
  }
  return {
    ok: true,
    document: {
      ...doc,
      endingAssignments: [...doc.endingAssignments, { ...row, id: newAssignmentId() }],
    },
  }
}