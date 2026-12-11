import type { ScoreVoice } from '../audio/patterns'
import {
  abcVoicesIncludedRoles,
  parseAbcVoicesText,
  printAbcHeader,
  printAbcVoicesSection,
  spanNotesFromRoleNotes,
} from './abc'
import { partEditingRoles, partLabel } from './documentQueries'
import { partContainerTicks, parsePartRef } from './partResolve'
import { partNotesForRole, partRoleHasNotes, replaceAbcVoicesOnPart } from './partNotesEdit'
import type { EditResult, SongDocument } from './types'

export function buildAbcVoicesText(
  doc: SongDocument,
  partId: string,
  selectedRole: ScoreVoice
): string | null {
  const ref = parsePartRef(partId)
  if (!ref) return null
  const containerTicks = partContainerTicks(doc, ref)
  if (containerTicks === null) return null
  const roles = abcVoicesIncludedRoles(partEditingRoles(doc, partId), selectedRole, (role) =>
    partRoleHasNotes(doc, partId, role)
  )
  return printAbcVoicesSection(
    roles,
    (role) => spanNotesFromRoleNotes(partNotesForRole(doc, partId, role)),
    doc.timeSignature,
    containerTicks
  )
}

export function buildAbcHeaderText(doc: SongDocument, partId: string): string {
  const title = partLabel(doc, partId) ?? doc.name
  return printAbcHeader(title, doc.timeSignature, doc.key)
}

export function applyAbcVoicesTextOnPart(
  doc: SongDocument,
  partId: string,
  selectedRole: ScoreVoice,
  voicesText: string
): EditResult & { parseError?: { line: number; message: string } } {
  const ref = parsePartRef(partId)
  if (!ref) return { ok: false, document: doc, error: 'Invalid part' }
  const containerTicks = partContainerTicks(doc, ref)
  if (containerTicks === null) return { ok: false, document: doc, error: 'Invalid part' }
  const allowed = abcVoicesIncludedRoles(partEditingRoles(doc, partId), selectedRole, (role) =>
    partRoleHasNotes(doc, partId, role)
  )
  const parsed = parseAbcVoicesText(voicesText, doc.timeSignature, containerTicks, allowed)
  if (parsed.ok === false) {
    return { ok: false, document: doc, error: parsed.error.message, parseError: parsed.error }
  }
  return replaceAbcVoicesOnPart(doc, partId, parsed.voices)
}
