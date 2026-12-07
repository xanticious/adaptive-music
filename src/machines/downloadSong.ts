import type { SongFileJson } from '../audio/songSchema'
import { slugifyName } from '../model/ids'

export function triggerJsonDownload(raw: SongFileJson, fileStem: string): void {
  const slug = slugifyName(fileStem) || 'song'
  const blob = new Blob([JSON.stringify(raw, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${slug}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}
