export function slugifyName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return base.length > 0 ? base : 'clip'
}

export function uniqueClipId(base: string, existing: Set<string>): string {
  const slug = slugifyName(base)
  if (!existing.has(slug)) return slug
  let n = 2
  while (existing.has(`${slug}-${n}`)) n++
  return `${slug}-${n}`
}

export function newAssignmentId(): string {
  return `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function parseBarBeatKey(key: string): { bar: number; beat: number } | null {
  const m = /^(\d+)\.(\d+)$/.exec(key.trim())
  if (!m) return null
  const bar = Number(m[1])
  const beat = Number(m[2])
  if (!Number.isFinite(bar) || !Number.isFinite(beat) || bar < 1 || beat < 1) return null
  return { bar, beat }
}

export function formatAssignmentBarBeat(at: { bar: number; beat: number }): string {
  return `${at.bar}.${at.beat}`
}
