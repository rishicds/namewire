/** The star promo lives in bin.ts's top level, so these spawn the real CLI. */
import { execFile } from 'node:child_process'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { beforeAll, describe, expect, it } from 'vitest'

const BIN = fileURLToPath(new URL('../src/bin.ts', import.meta.url))
const STAR = 'Star it on GitHub'
let home = ''

beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'namewire-promo-'))
})

async function namewire(args: string[], extraEnv: Record<string, string> = {}) {
  const env: NodeJS.ProcessEnv = { ...process.env, NAMEWIRE_HOME: home, ...extraEnv }
  if (!('CI' in extraEnv)) delete env.CI
  if (!('NAMEWIRE_NO_PROMO' in extraEnv)) delete env.NAMEWIRE_NO_PROMO
  const { stdout, stderr } = await promisify(execFile)(
    process.execPath,
    ['--conditions=@namewire/source', BIN, ...args],
    { env, cwd: home },
  )
  return { stdout, stderr }
}

describe('star promo', { timeout: 30_000 }, () => {
  it('prints to stderr after a human run, never stdout', async () => {
    const r = await namewire(['set-base'])
    expect(r.stderr).toContain(STAR)
    expect(r.stdout).not.toContain(STAR)
  })

  it('is absent with --json', async () => {
    const r = await namewire(['set-base', '--json'])
    expect(JSON.parse(r.stdout)).toEqual({ base: null })
    expect(r.stderr).not.toContain(STAR)
  })

  it('is absent for the MCP server', async () => {
    const r = await namewire(['mcp', '--help'])
    expect(r.stdout + r.stderr).not.toContain(STAR)
  })

  it('is absent under CI', async () => {
    expect((await namewire(['set-base'], { CI: 'true' })).stderr).not.toContain(STAR)
  })

  it('is absent with NAMEWIRE_NO_PROMO', async () => {
    expect((await namewire(['set-base'], { NAMEWIRE_NO_PROMO: '1' })).stderr).not.toContain(STAR)
  })
})

describe('banner', () => {
  it('names the telemetry opt-out while telemetry is on', async () => {
    const { banner } = await import('../src/ui.ts')
    const on = banner('1.2.3', false, true)
    expect(on).toContain('███╗   ██╗')
    expect(on).toContain('v1.2.3')
    expect(on).toContain('NAMEWIRE_TELEMETRY=0')
    expect(banner('1.2.3', false, false)).not.toContain('NAMEWIRE_TELEMETRY')
  })

  it('asks for a star with a clickable link in a terminal, plain text otherwise', async () => {
    const { banner, link } = await import('../src/ui.ts')
    expect(banner('1.2.3', true, false)).toContain('\x1b]8;;https://github.com/rishicds/namewire\x07')
    expect(banner('1.2.3', false, false)).toContain('Star namewire on GitHub')
    expect(link('https://x.test', 'x', false)).toBe('x')
    expect(link('https://x.test', 'x', true)).toBe('\x1b]8;;https://x.test\x07x\x1b]8;;\x07')
  })
})
