import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const destDir = path.join(root, 'data', 'soundfonts')
const destFile = path.join(destDir, 'GeneralUser-GS.sf2')

const SOURCE_URL =
  'https://github.com/mrbumpy409/GeneralUser-GS/raw/main/GeneralUser-GS.sf2'

function isSoundfont(buf) {
  if (buf.byteLength < 4) return false
  const tag = String.fromCharCode(buf[0], buf[1], buf[2], buf[3])
  return tag === 'RIFF' || tag === 'RIFS'
}

fs.mkdirSync(destDir, { recursive: true })

if (fs.existsSync(destFile)) {
  const existing = fs.readFileSync(destFile)
  if (isSoundfont(existing)) {
    process.stdout.write(`Already present: ${destFile}\n`)
    process.exit(0)
  }
  fs.unlinkSync(destFile)
}

process.stdout.write(`Downloading ${SOURCE_URL}\n`)

const res = await fetch(SOURCE_URL, { redirect: 'follow' })
if (!res.ok) {
  process.stderr.write(`Download failed: HTTP ${res.status}\n`)
  process.exit(1)
}

const buf = Buffer.from(await res.arrayBuffer())
if (!isSoundfont(buf)) {
  process.stderr.write('Download was not a soundfont (expected RIFF header).\n')
  process.exit(1)
}

fs.writeFileSync(destFile, buf)
process.stdout.write(`Wrote ${destFile} (${buf.length} bytes)\n`)