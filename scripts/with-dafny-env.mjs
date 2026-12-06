/**
 * Prepends Dafny to PATH for child processes. Override install location with DAFNY_HOME.
 * Windows default: D:\Programs\dafny (common manual install path).
 */
import { spawnSync } from 'node:child_process'

const defaultWin = 'D:\\Programs\\dafny'
const dafnyHome =
  process.env.DAFNY_HOME ??
  (process.platform === 'win32' ? defaultWin : '/usr/local/bin')

const pathKey = process.platform === 'win32' ? 'Path' : 'PATH'
const existing = process.env[pathKey] ?? ''
const sep = process.platform === 'win32' ? ';' : ':'
const env = { ...process.env, [pathKey]: `${dafnyHome}${sep}${existing}` }

const [cmd, ...args] = process.argv.slice(2)
if (!cmd) {
  console.error('Usage: node scripts/with-dafny-env.mjs <command> [args...]')
  process.exit(1)
}

const result = spawnSync(cmd, args, { stdio: 'inherit', env, shell: process.platform === 'win32' })
process.exit(result.status ?? 1)