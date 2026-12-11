export function generalUserSoundfontUrl(): string {
  const base = import.meta.env.BASE_URL
  const prefix = base.endsWith('/') ? base : `${base}/`
  return `${prefix}data/soundfonts/GeneralUser-GS.sf2`
}

export function isSoundfontBinary(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 4) return false
  const head = new Uint8Array(buf, 0, 4)
  const tag = String.fromCharCode(head[0]!, head[1]!, head[2]!, head[3]!)
  return tag === 'RIFF' || tag === 'RIFS'
}
