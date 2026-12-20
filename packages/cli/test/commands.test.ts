/**
 * Every command end to end, through citty, against in-memory fakes. Each test gets a temp
 * project folder, a temp NAMEWIRE_HOME, env-var credentials and a fake keychain, so
 * nothing touches the network, the OS keychain or the real home folder.
 */
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import {
  type DnsLookup,
  defineProvider,
  defineTarget,
  NamewireError,
  type Plugin,
} from '@rishicds/namewire-core'
import { fakeDns, fakeTarget, memoryProvider } from '@rishicds/namewire-core/testing'
import server from '@rishicds/namewire-target-server'
import { type CommandDef, runCommand } from 'citty'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readCredentials, saveCredentials } from '../src/settings.ts'

const env = vi.hoisted(() => ({
  cwd: '',
  plugins: [] as unknown[],
  dns: undefined as unknown,
  keychain: new Map<string, string>(),
  keychainReads: [] as string[],
}))

// The real composition root, with fake plugins and DNS swapped in.
vi.mock('../src/runtime.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/runtime.ts')>()
  return {
    ...real,
    createRuntime: (cwd?: string) =>
      real.createRuntime(cwd ?? env.cwd, {
        plugins: env.plugins as Plugin[],
        dns: env.dns as DnsLookup,
      }),
  }
})

vi.mock('@napi-rs/keyring', () => ({
  Entry: class {
    id: string
    constructor(_service: string, id: string) {
      this.id = id
    }
    getPassword() {
      env.keychainReads.push(this.id)
      return env.keychain.get(this.id) ?? null
    }
    setPassword(v: string) {
      env.keychain.set(this.id, v)
    }
    deletePassword() {
      env.keychain.delete(this.id)
    }
  },
}))

class Exit extends Error {
  code: number
  constructor(code: number) {
    super(`exit ${code}`)
    this.code = code
  }
}

const CNAME = (d: string) => [{ name: d, type: 'CNAME' as const, content: 'abc.vercel-dns.com' }]

let provider: ReturnType<typeof memoryProvider>
let vercel: ReturnType<typeof fakeTarget>
let out = ''
let err = ''

function setup(zones: Parameters<typeof memoryProvider>[0] = { 'shop.com': [] }) {
  provider = memoryProvider(zones, { id: 'memory' })
  vercel = fakeTarget({ id: 'vercel', name: 'Vercel', records: CNAME })
  const netlify = fakeTarget({
    id: 'netlify',
    name: 'Netlify',
    records: (d) => [{ name: d, type: 'CNAME', content: 'shop.netlify.app' }],
  })
  env.plugins = [
    defineProvider({
      id: 'memory',
      name: 'Memory DNS',
      credentials: [{ key: 'token', label: 'API token', secret: true, env: 'MEMORY_DNS_TOKEN' }],
      create: () => provider,
    }),
    defineTarget({
      id: 'vercel',
      name: 'Vercel',
      credentials: [],
      detect: async () => ({ target: 'vercel', project: 'shop', confidence: 0.9, reason: '.vercel' }),
      create: () => vercel,
    }),
    defineTarget({ id: 'netlify', name: 'Netlify', credentials: [], create: () => netlify }),
    server,
  ]
  env.dns = fakeDns(provider)
}

beforeEach(async () => {
  env.cwd = await mkdtemp(join(tmpdir(), 'namewire-cli-'))
  env.keychain.clear()
  env.keychainReads = []
  vi.stubEnv('NAMEWIRE_HOME', await mkdtemp(join(tmpdir(), 'namewire-home-')))
  vi.stubEnv('MEMORY_DNS_TOKEN', 'test-token')
  vi.stubEnv('CI', '')
  vi.stubGlobal('fetch', async (url: string) =>
    String(url).includes('rdap') ? new Response('{}', { status: 404 }) : new Response(null, { status: 200 }),
  )
  vi.spyOn(process.stdout, 'write').mockImplementation((s) => {
    out += String(s)
    return true
  })
  vi.spyOn(process.stderr, 'write').mockImplementation((s) => {
    err += String(s)
    return true
  })
  vi.spyOn(process, 'exit').mockImplementation((code) => {
    throw new Exit(Number(code ?? 0))
  })
  setup()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  process.exitCode = undefined
})

/** Run `namewire <name> ...rest`; returns the exit code and what was printed. */
async function cli(name: string, ...rest: string[]) {
  const cmd = (await import(`../src/commands/${name}.ts`)).default as CommandDef
  out = ''
  err = ''
  let code = 0
  try {
    await runCommand(cmd, { rawArgs: rest })
  } catch (e) {
    if (!(e instanceof Exit)) throw e
    code = e.code
  }
  code ||= Number(process.exitCode ?? 0)
  process.exitCode = undefined
  const stdout = stripVTControlCharacters(out)
  return { code, stdout, stderr: stripVTControlCharacters(err), json: () => JSON.parse(stdout) }
}

const lockfile = async () => JSON.parse(await readFile(join(env.cwd, 'namewire.lock'), 'utf8'))
const zone = (name = 'shop.com') => provider.zones.get(name) ?? []

describe('connect', () => {
  it('takes the domain as a positional argument', async () => {
    const r = await cli('connect', 'app.shop.com', '--yes', '--json')
    expect(r.code).toBe(0)
    expect(r.json().plan.domain).toBe('app.shop.com')
  })

  it('takes the domain as --domain', async () => {
    const r = await cli('connect', '--domain', 'App.Shop.com', '--yes', '--json')
    expect(r.json().plan.domain).toBe('app.shop.com')
  })

  it('--dry-run shows the plan, exits 2 and writes nothing', async () => {
    const r = await cli('connect', 'app.shop.com', '--dry-run')
    expect(r.code).toBe(2)
    expect(r.stdout).toContain('+ CNAME app.shop.com → abc.vercel-dns.com')
    expect(provider.calls).toEqual([])
    expect(vercel.attachCalls).toEqual([])
    await expect(readFile(join(env.cwd, 'namewire.lock'))).rejects.toThrow()
    await expect(readFile(join(env.cwd, 'domains.config.ts'))).rejects.toThrow()
  })

  it('refuses to change DNS without --yes when nobody can answer a prompt', async () => {
    const r = await cli('connect', 'app.shop.com')
    expect(r.code).toBe(1)
    expect(r.stdout).toContain('re-run with --yes')
    expect(provider.calls).toEqual([])

    const j = await cli('connect', 'app.shop.com', '--json')
    expect(j.json().error).toMatchObject({ code: 'VALIDATION', fix: expect.stringContaining('--yes') })
  })

  it('--yes applies, then writes the lockfile and domains.config.ts', async () => {
    const r = await cli('connect', 'app.shop.com', '--yes')
    expect(r.code).toBe(0)
    expect(zone()).toMatchObject([{ name: 'app.shop.com', type: 'CNAME', content: 'abc.vercel-dns.com' }])
    expect(vercel.attachCalls).toEqual(['app.shop.com'])
    expect((await lockfile()).domains['app.shop.com']).toMatchObject({
      zone: 'shop.com',
      provider: 'memory',
      target: { id: 'vercel', project: 'shop' },
      records: [{ name: 'app.shop.com', content: 'abc.vercel-dns.com' }],
    })
    const config = await readFile(join(env.cwd, 'domains.config.ts'), 'utf8')
    expect(config).toContain('domain: "app.shop.com"')
    expect(config).toContain('provider: "memory"')
    expect(r.stdout).toContain('Live')
  })

  it('adopts on the second run: zero changes, no --yes needed, nothing sent to DNS', async () => {
    await cli('connect', 'app.shop.com', '--yes')
    const calls = provider.calls.length
    const r = await cli('connect', '--json') // domain and target come from domains.config.ts
    expect(r.code).toBe(0)
    expect(r.json()).toMatchObject({ applied: true, plan: { domain: 'app.shop.com', changes: [] } })
    expect(r.json().plan.target.attach).toBe(false)
    expect(provider.calls).toHaveLength(calls)
  })

  it('paste-records mode applies exactly the pasted records', async () => {
    const file = join(env.cwd, 'records.txt')
    await writeFile(file, 'Type\tName\tValue\nA\t@\t185.158.133.1\nTXT\t_lovable\tlovable_verify=abc\n')
    const r = await cli('connect', 'shop.com', '--records', file, '--yes', '--json')
    expect(r.code).toBe(0)
    expect(r.json().plan.target).toBeUndefined()
    expect(zone().map((x) => `${x.type} ${x.name} ${x.content}`)).toEqual([
      'A shop.com 185.158.133.1',
      'TXT _lovable.shop.com lovable_verify=abc',
    ])
  })

  it('--json prints one machine-readable result: plan, outcome and verify', async () => {
    const r = await cli('connect', 'app.shop.com', '--yes', '--json')
    const result = r.json()
    expect(Object.keys(result).sort()).toEqual(['applied', 'outcome', 'plan', 'verify'])
    expect(result.applied).toBe(true)
    expect(result.plan.id).toMatch(/^plan_[a-z0-9]+$/)
    expect(result.outcome.snapshotId).toEqual(expect.any(String))
    expect(result.verify).toEqual({ live: true, dns: true, https: true, target: { state: 'live' } })
    expect(r.stdout).not.toContain('Plan') // no human chrome in JSON mode
  })

  it('a server target warns about a static IP in the plan', async () => {
    const r = await cli('connect', 'app.shop.com', '--target', 'server', '--ip', '203.0.113.10', '--dry-run')
    expect(r.stdout).toContain('! namewire cannot tell whether an IP is static')
    const j = await cli(
      'connect',
      'app.shop.com',
      '--target',
      'server',
      '--ip',
      '203.0.113.10',
      '--yes',
      '--json',
    )
    expect(j.json().plan.warnings).toEqual([expect.stringContaining('static')])
  })

  it('a server target prints the HTTPS snippet', async () => {
    const r = await cli('connect', 'app.shop.com', '--target', 'server', '--ip', '203.0.113.10', '--yes')
    expect(r.code).toBe(0)
    expect(zone()).toMatchObject([{ type: 'A', content: '203.0.113.10' }])
    expect(r.stdout).toContain('Caddyfile')
    expect(r.stdout).toContain('reverse_proxy localhost:3000')
    expect(r.stdout).toContain('sudo certbot --nginx -d app.shop.com')
  })
})

describe('status', () => {
  it('reports a record edited by hand as drift, exits 2, and writes nothing', async () => {
    await cli('connect', 'app.shop.com', '--yes')
    const [record] = zone()
    if (record) record.content = 'hijacked.example.net'
    const calls = provider.calls.length
    const before = await readFile(join(env.cwd, 'namewire.lock'), 'utf8')

    const r = await cli('status', '--json')
    expect(r.code).toBe(2)
    expect(r.json()[0].drift).toMatchObject([
      { expected: { content: 'abc.vercel-dns.com' }, found: { content: 'hijacked.example.net' } },
    ])
    expect(provider.calls).toHaveLength(calls)
    expect(await readFile(join(env.cwd, 'namewire.lock'), 'utf8')).toBe(before)

    const human = await cli('status')
    expect(human.stdout).toContain('1 record changed by hand')
  })
})

describe('disconnect', () => {
  it('shows the detach step and detaches only after a yes', async () => {
    await cli('connect', 'app.shop.com', '--yes')
    const dry = await cli('disconnect', '--dry-run')
    expect(dry.stdout).toContain('detach app.shop.com from shop on Vercel')
    expect(vercel.detachCalls).toEqual([])

    const r = await cli('disconnect', '--yes', '--json')
    expect(r.code).toBe(0)
    expect(r.json().plan.detach).toEqual({ id: 'vercel', name: 'Vercel', project: 'shop' })
    expect(vercel.detachCalls).toEqual(['app.shop.com'])
  })

  it('says how to finish by hand when the platform refuses to detach, and exits 1', async () => {
    await cli('connect', 'app.shop.com', '--yes')
    vercel.detach = async () => {
      throw new NamewireError('AUTH_FAILED', 'Vercel said: forbidden')
    }
    const r = await cli('disconnect', '--yes')
    expect(r.code).toBe(1)
    expect(r.stdout).toContain('still attached to shop on Vercel')
    expect(r.stdout).toContain('Fix:')
    expect(zone()).toEqual([])
  })

  it('removes only managed records; everything else on the zone survives', async () => {
    setup({
      'shop.com': [
        { name: '@', type: 'MX', content: 'mx.mail.com', priority: 10 },
        { name: '@', type: 'TXT', content: 'google-site-verification=keep-me' },
      ],
    })
    await cli('connect', 'app.shop.com', '--yes')
    expect(zone()).toHaveLength(3)

    const r = await cli('disconnect', '--yes', '--json') // domain from domains.config.ts
    expect(r.code).toBe(0)
    expect(
      zone()
        .map((x) => x.type)
        .sort(),
    ).toEqual(['MX', 'TXT'])
    expect((await lockfile()).domains).toEqual({})
  })
})

describe('undo', () => {
  it('restores the zone from the snapshot taken before the last apply', async () => {
    setup({ 'shop.com': [{ name: 'app', type: 'A', content: '198.51.100.7' }] })
    await cli('connect', 'app.shop.com', '--yes')
    expect(zone()).toMatchObject([{ type: 'CNAME' }])

    const r = await cli('undo', 'app.shop.com', '--yes', '--json')
    expect(r.code).toBe(0)
    expect(r.json().plan.kind).toBe('restore')
    expect(zone()).toMatchObject([{ name: 'app.shop.com', type: 'A', content: '198.51.100.7' }])
  })
})

describe('move', () => {
  it('switches the managed record to the new target and remembers it', async () => {
    await cli('connect', 'app.shop.com', '--yes')
    const r = await cli('move', '--to', 'netlify', '--project', 'shop-n', '--yes', '--json')
    expect(r.code).toBe(0)
    expect(r.json().plan.changes).toMatchObject([{ action: 'update' }])
    expect(zone()).toMatchObject([{ name: 'app.shop.com', content: 'shop.netlify.app' }])
    const config = await readFile(join(env.cwd, 'domains.config.ts'), 'utf8')
    expect(config).toContain('"netlify"')
    expect((await lockfile()).domains['app.shop.com'].target).toEqual({ id: 'netlify', project: 'shop-n' })
    expect(r.json().plan.detach).toEqual({ id: 'vercel', name: 'Vercel', project: 'shop' })
    expect(vercel.detachCalls).toEqual(['app.shop.com'])
  })

  it('shows the detach line in the move plan and detaches nothing on --dry-run', async () => {
    await cli('connect', 'app.shop.com', '--yes')
    const r = await cli('move', '--to', 'netlify', '--project', 'shop-n', '--dry-run')
    expect(r.stdout).toContain('detach app.shop.com from shop on Vercel')
    expect(vercel.detachCalls).toEqual([])
  })
})

describe('set-base', () => {
  it('stores a base domain that connect then offers as <project>.<base>', async () => {
    setup({ 'rishipaul.com': [] })
    expect((await cli('set-base', 'RishiPaul.com.', '--json')).json()).toEqual({ base: 'rishipaul.com' })
    expect((await cli('set-base', '--json')).json()).toEqual({ base: 'rishipaul.com' })
    const stored = await readFile(join(process.env.NAMEWIRE_HOME as string, 'config.json'), 'utf8')
    expect(JSON.parse(stored)).toEqual({ base: 'rishipaul.com' })

    const r = await cli('connect', '--yes', '--json')
    expect(r.json().plan.domain).toBe('shop.rishipaul.com')
  })

  it('rejects something that is not a domain', async () => {
    const r = await cli('set-base', 'not a domain', '--json')
    expect(r.code).toBe(1)
    expect(r.json().error.code).toBe('VALIDATION')
  })
})

describe('login', () => {
  const plugin = () => env.plugins[0] as Plugin

  it('reads credentials from env vars first, without touching the keychain', () => {
    env.keychain.set('memory', JSON.stringify({ token: 'from-keychain' }))
    expect(readCredentials(plugin())).toEqual({ token: 'test-token' })
    expect(env.keychainReads).toEqual([])
  })

  it('falls back to the keychain when the env var is missing', () => {
    vi.stubEnv('MEMORY_DNS_TOKEN', '')
    expect(readCredentials(plugin())).toBeUndefined()
    env.keychain.set('memory', JSON.stringify({ token: 'from-keychain' }))
    expect(readCredentials(plugin())).toEqual({ token: 'from-keychain' })
  })

  it('without a terminal, says which env var to set instead of prompting', async () => {
    const r = await cli('login', 'memory', '--json')
    expect(r.code).toBe(1)
    expect(r.json().error).toMatchObject({
      code: 'NOT_CONFIGURED',
      fix: expect.stringContaining('MEMORY_DNS_TOKEN'),
    })
  })

  it('--remove forgets the stored key', async () => {
    env.keychain.set('memory', '{"token":"x"}')
    expect((await cli('login', 'memory', '--remove', '--json')).json()).toEqual({ removed: 'memory' })
    expect(env.keychain.has('memory')).toBe(false)
  })

  it('names the known services when given an unknown one', async () => {
    const r = await cli('login', 'nope', '--json')
    expect(r.json().error.fix).toContain('memory, vercel, netlify, server')
  })
})

describe('.env written by login --env', () => {
  const plugin = () => env.plugins[0] as Plugin

  it('is read back by later runs', async () => {
    vi.stubEnv('MEMORY_DNS_TOKEN', undefined)
    await saveCredentials(plugin(), { token: 'from-dotenv' }, { env: true, cwd: env.cwd })
    const r = await cli('doctor')
    expect(r.stdout).toContain('✓ Memory DNS')
    expect(process.env.MEMORY_DNS_TOKEN).toBe('from-dotenv')
    expect(r.stdout).not.toContain('from-dotenv')
    const c = await cli('connect', 'app.shop.com', '--yes', '--json')
    expect(c.json().applied).toBe(true)
  })

  it('never overrides a variable already set in the environment', async () => {
    await saveCredentials(plugin(), { token: 'from-dotenv' }, { env: true, cwd: env.cwd })
    await cli('doctor')
    expect(process.env.MEMORY_DNS_TOKEN).toBe('test-token')
  })

  it('a missing .env is fine', async () => {
    expect((await cli('doctor')).code).toBe(0)
  })
})

describe('doctor', () => {
  it('lists each connected account and target', async () => {
    const r = await cli('doctor')
    expect(r.code).toBe(0)
    expect(r.stdout).toContain('✓ Memory DNS · 1 domains')
    expect(r.stdout).toContain('✓ Vercel')
    expect(r.stdout).toContain('✓ Server')
  })

  it('shows the fix for a broken account and exits 1', async () => {
    provider.listDomains = async () => {
      throw new NamewireError('AUTH_FAILED', 'Token rejected.')
    }
    const r = await cli('doctor')
    expect(r.code).toBe(1)
    expect(r.stdout).toContain('✗ Memory DNS: Token rejected.')
    expect(r.stdout).toContain('Fix: The key was rejected.')

    const j = await cli('doctor', '--json')
    expect(j.json().providers).toEqual([
      { provider: 'memory', ok: false, error: expect.objectContaining({ code: 'AUTH_FAILED' }) },
    ])
  })

  it('says how to connect a DNS provider when none is', async () => {
    vi.stubEnv('MEMORY_DNS_TOKEN', '')
    const r = await cli('doctor')
    expect(r.stdout).toContain('No DNS provider connected')
  })
})
