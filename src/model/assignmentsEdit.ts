import { endingSlotTaken, interludeSlotTaken } from './assignments'
import { newAssignmentId } from './ids'
import type { EditResult, InterludeAssignment, SongDocument } from './types'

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

export function removeInterludeAssignment(doc: SongDocument, id: string): EditResult {
  const next = doc.transitions.filter((row) => row.id !== id)
  if (next.length === doc.transitions.length) {
    return { ok: false, document: doc, error: 'Unknown assignment' }
  }
  return { ok: true, document: { ...doc, transitions: next } }
}

export function removeEndingAssignment(doc: SongDocument, id: string): EditResult {
  const next = doc.endingAssignments.filter((row) => row.id !== id)
  if (next.length === doc.endingAssignments.length) {
    return { ok: false, document: doc, error: 'Unknown assignment' }
  }
  return { ok: true, document: { ...doc, endingAssignments: next } }
}

export function updateInterludeAssignment(
  doc: SongDocument,
  id: string,
  patch: Partial<Omit<InterludeAssignment, 'id'>>
): EditResult {
  const row = doc.transitions.find((t) => t.id === id)
  if (!row) return { ok: false, document: doc, error: 'Unknown assignment' }
  const next: InterludeAssignment = { ...row, ...patch }
  if (next.fromTier === next.toTier) {
    return { ok: false, document: doc, error: 'Origin and target must differ' }
  }
  if (!doc.interludes[next.interludeId]) {
    return { ok: false, document: doc, error: 'Unknown interlude clip' }
  }
  const others = doc.transitions.filter((t) => t.id !== id)
  if (interludeSlotTaken(others, next)) {
    return { ok: false, document: doc, error: 'Slot already assigned' }
  }
  return {
    ok: true,
    document: {
      ...doc,
      transitions: doc.transitions.map((t) => (t.id === id ? next : t)),
    },
  }
}

export function updateEndingAssignment(
  doc: SongDocument,
  id: string,
  patch: Partial<Omit<SongDocument['endingAssignments'][0], 'id'>>
): EditResult {
  const row = doc.endingAssignments.find((t) => t.id === id)
  if (!row) return { ok: false, document: doc, error: 'Unknown assignment' }
  const next = { ...row, ...patch }
  if (!doc.endings[next.endingId]) {
    return { ok: false, document: doc, error: 'Unknown ending clip' }
  }
  const others = doc.endingAssignments.filter((t) => t.id !== id)
  if (endingSlotTaken(others, next)) {
    return { ok: false, document: doc, error: 'Slot already assigned' }
  }
  return {
    ok: true,
    document: {
      ...doc,
      endingAssignments: doc.endingAssignments.map((t) => (t.id === id ? next : t)),
    },
  }
}
