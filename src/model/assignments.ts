import {
  endingSlotTaken,
  interludeSlotTaken,
} from './assignmentsSlot'
import { newAssignmentId } from './ids'
import type { EditResult, InterludeAssignment, SongDocument } from './types'

export {
  endingSlotKey,
  endingSlotTaken,
  interludeSlotKey,
  interludeSlotTaken,
} from './assignmentsSlot'
export type { EndingSlotRow, InterludeSlotRow } from './assignmentsSlot'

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
  if (interludeSlotTaken(doc.transitions, row)) {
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
  if (endingSlotTaken(doc.endingAssignments, row)) {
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