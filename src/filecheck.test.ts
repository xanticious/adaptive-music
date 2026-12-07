import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const REPO_ROOT = join(import.meta.dirname, '..')
const SRC_ROOT = join(REPO_ROOT, 'src')
const EXCLUDES_PATH = join(REPO_ROOT, '.filecheck.excludes.json')

function toPosix(path: string): string {
  return path.replace(/\\/g, '/')
}

function walkSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkSourceFiles(full, acc)
      continue
    }
    if (!/\.tsx?$/.test(name)) continue
    if (/\.test\.tsx?$/.test(name)) continue
    acc.push(full)
  }
  return acc
}

function loadExcludes(): Set<string> {
  if (!existsSync(EXCLUDES_PATH)) {
    throw new Error(`Missing ${toPosix(relative(REPO_ROOT, EXCLUDES_PATH))}`)
  }
  const raw = JSON.parse(readFileSync(EXCLUDES_PATH, 'utf8')) as unknown
  if (!Array.isArray(raw) || !raw.every((e) => typeof e === 'string')) {
    throw new Error('.filecheck.excludes.json must be a JSON array of path strings')
  }
  return new Set(raw.map(toPosix))
}

function colocatedTestExists(sourcePath: string): boolean {
  const match = /^(.*)\.(tsx?)$/.exec(sourcePath)
  if (!match) return false
  const base = match[1]!
  return existsSync(`${base}.test.ts`) || existsSync(`${base}.test.tsx`)
}

describe('filecheck', () => {
  it('each non-excluded source file under src/ has a colocated unit test', () => {
    const excludes = loadExcludes()
    const sources = walkSourceFiles(SRC_ROOT)
    const missing: string[] = []

    for (const abs of sources) {
      const rel = toPosix(relative(REPO_ROOT, abs))
      if (excludes.has(rel)) continue
      if (!colocatedTestExists(abs)) {
        missing.push(rel)
      }
    }

    expect(missing).toEqual([])
  })
})
