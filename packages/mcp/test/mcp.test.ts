import { Client, InMemoryTransport } from '@modelcontextprotocol/client'
import {
  createKit,
  type Detection,
  type DomainStatus,
  defineTarget,
  type Plan,
  type Quote,
  type VerifyResult,
} from '@rishicds/namewire-core'
import { fakeDns, fakeTarget, memoryProvider, memoryStore } from '@rishicds/namewire-core/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createServer, startMcpServer } from '../src/index.ts'

const serveStdio = vi.hoisted(() => vi.fn())
vi.mock('@modelcontextprotocol/server/stdio', () => ({ serveStdio }))

const vercelDetector = defineTarget({
  id: 'vercel',
  name: 'Vercel',
  credentials: [],
  detect: async (dir) =>
    dir === '/repo' ? { target: 'vercel', project: 'shop', confidence: 0.9, reason: '.vercel' } : null,
  create: () => {
    throw new Error('not used')
  },
})

function setup(opts: { checkAvailability?: (names: readonly string[]) => Promise<Quote[]> } = {}) {
  const provider = Object.assign(memoryProvider({ 'shop.com': [] }, { id: 'cloudflare' }), {
    checkAvailability: opts.checkAvailability,
  })
  const target = fakeTarget({
    id: 'vercel',
    name: 'Vercel',
    records: (d) => [{ name: d, type: 'CNAME', content: 'abc.vercel-dns.com' }],
  })
  const kit = createKit({
    providers: [provider],
    targets: { vercel: target },
    store: memoryStore(),
    dns: fakeDns(provider),
    // HTTPS answers; RDAP knows shop.com and nothing else.
    fetch: (async (url: string) =>
      String(url).includes('rdap')
        ? String(url).endsWith('/shop.com')
          ? Response.json({ events: [{ eventAction: 'expiration', eventDate: '2030-01-02T00:00:00Z' }] })
          : new Response(null, { status: 404 })
        : new Response(null, { status: 200 })) as unknown as typeof fetch,
    sleep: async () => {},
  })
  const server = createServer({ kit, targetPlugins: [vercelDetector], cwd: '/repo', version: '0.0.0' })
  return { kit, provider, target, server }
}

async function connect(opts: Parameters<typeof setup>[0] = {}) {
  const ctx = setup(opts)
  const [a, b] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '0.0.0' })
  await Promise.all([ctx.server.connect(a), client.connect(b)])
  return { ...ctx, client }
}

type Result = { content: { text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean }
const text = (r: unknown) => (r as Result).content[0]?.text ?? ''
type Data = {
  plan: Plan
  detections: Detection[]
  error: { code: string; fix: string }
  verify: VerifyResult
  statuses: DomainStatus[]
}
const data = (r: unknown) => (r as Result).structuredContent as Data
const STAR = 'github.com/rishicds/namewire'

async function planned(client: Client, domain = 'app.shop.com') {
  const r = await client.callTool({
    name: 'plan_connect',
    arguments: { domain, target: 'vercel', project: 'p' },
  })
  return { r, planId: data(r).plan.id }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('mcp server', () => {
  it('exposes only the safe tool set, with apply marked destructive', async () => {
    const { client } = await connect()
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual([
      'apply_plan',
      'check_availability',
      'detect_project',
      'plan_connect',
      'status',
    ])
    expect(tools.find((t) => t.name === 'apply_plan')?.annotations?.destructiveHint).toBe(true)
    expect(tools.find((t) => t.name === 'plan_connect')?.annotations?.readOnlyHint).toBe(true)
  })

  it('declares each tool’s inputs and annotations', async () => {
    const { client } = await connect()
    const tools = Object.fromEntries((await client.listTools()).tools.map((t) => [t.name, t]))
    const shape = (name: string) => {
      const s = tools[name]?.inputSchema as { properties?: object; required?: string[] }
      return { props: Object.keys(s.properties ?? {}).sort(), required: [...(s.required ?? [])].sort() }
    }
    expect(shape('detect_project')).toEqual({ props: ['dir'], required: [] })
    expect(shape('plan_connect')).toEqual({
      props: ['domain', 'project', 'provider', 'target'],
      required: ['domain', 'project', 'target'],
    })
    expect(shape('apply_plan')).toEqual({ props: ['planId'], required: ['planId'] })
    expect(shape('status')).toEqual({ props: ['domain'], required: [] })
    expect(shape('check_availability')).toEqual({ props: ['names'], required: ['names'] })

    for (const name of ['detect_project', 'plan_connect', 'status', 'check_availability'])
      expect(tools[name]?.annotations?.readOnlyHint, name).toBe(true)
    expect(tools.apply_plan?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
    })
  })

  it('detect_project reads the server folder by default, or the one given', async () => {
    const { client } = await connect()
    const here = await client.callTool({ name: 'detect_project', arguments: {} })
    expect(data(here).detections).toEqual([
      { target: 'vercel', project: 'shop', confidence: 0.9, reason: '.vercel' },
    ])
    const elsewhere = await client.callTool({ name: 'detect_project', arguments: { dir: '/other' } })
    expect(text(elsewhere)).toContain('No deployment detected')
  })

  it('plan_connect never writes: the zone and the target are untouched', async () => {
    const { client, provider, target } = await connect()
    const before = structuredClone(provider.zones)
    const { r } = await planned(client)
    expect(text(r)).toContain('+ CNAME app.shop.com → abc.vercel-dns.com')
    expect(text(r)).toContain('get an explicit yes')
    expect(provider.zones).toEqual(before)
    expect(provider.calls).toHaveLength(0)
    expect(target.attachCalls).toEqual([])
  })

  it('apply_plan applies by plan ID and waits for it to go live', async () => {
    const { client, provider, target } = await connect()
    const { planId } = await planned(client)
    const applied = await client.callTool({ name: 'apply_plan', arguments: { planId } })
    expect(applied.isError).toBeFalsy()
    expect(text(applied)).toBe('Live: https://app.shop.com')
    expect(data(applied).verify).toMatchObject({ live: true })
    expect(provider.calls).toHaveLength(1)
    expect(target.attachCalls).toEqual(['app.shop.com'])
  })

  it('a plan that moves the domain shows the detach step, which only apply_plan carries out', async () => {
    const { client, target } = await connect()
    await client.callTool({ name: 'apply_plan', arguments: { planId: (await planned(client)).planId } })
    const r = await client.callTool({
      name: 'plan_connect',
      arguments: { domain: 'app.shop.com', target: 'vercel', project: 'q' },
    })
    expect(text(r)).toContain('↘ detach app.shop.com from p on Vercel')
    expect(text(r)).toContain('get an explicit yes')
    expect(target.detachCalls).toEqual([])

    const applied = await client.callTool({ name: 'apply_plan', arguments: { planId: data(r).plan.id } })
    expect(applied.isError).toBeFalsy()
    expect(target.detachCalls).toEqual(['app.shop.com'])
  })

  it('apply_plan says so, with a fix, when the old project refuses to let go', async () => {
    const { client, target } = await connect()
    await client.callTool({ name: 'apply_plan', arguments: { planId: (await planned(client)).planId } })
    target.detach = async () => {
      throw new Error('Vercel said: forbidden')
    }
    const r = await client.callTool({
      name: 'plan_connect',
      arguments: { domain: 'app.shop.com', target: 'vercel', project: 'q' },
    })
    const applied = await client.callTool({ name: 'apply_plan', arguments: { planId: data(r).plan.id } })
    expect(text(applied)).toContain('still attached to p on Vercel')
    expect(text(applied)).toContain('Fix: Nothing to undo')
  })

  it('apply_plan with an unknown plan ID returns PLAN_NOT_FOUND with a fix', async () => {
    const { client, provider } = await connect()
    const r = await client.callTool({ name: 'apply_plan', arguments: { planId: 'plan_doesnotexist' } })
    expect(r.isError).toBe(true)
    expect(data(r).error).toMatchObject({ code: 'PLAN_NOT_FOUND', fix: expect.any(String) })
    expect(text(r)).toMatch(/^PLAN_NOT_FOUND: .*\nFix: /)
    expect(provider.calls).toHaveLength(0)
  })

  it('apply_plan with a stale plan returns STALE_PLAN and writes nothing', async () => {
    const { client, provider } = await connect()
    const { planId } = await planned(client)
    await provider.applyChanges('shop.com', [
      { action: 'create', record: { name: 'app.shop.com', type: 'A', content: '198.51.100.1' } },
    ])
    const r = await client.callTool({ name: 'apply_plan', arguments: { planId } })
    expect(r.isError).toBe(true)
    expect(data(r).error).toMatchObject({ code: 'STALE_PLAN', fix: expect.stringContaining('new plan') })
    expect(provider.calls).toHaveLength(1) // only the hand edit above
  })

  it('status reports managed domains, drift and expiry', async () => {
    const { client, provider } = await connect()
    const empty = await client.callTool({ name: 'status', arguments: {} })
    expect(text(empty)).toContain('does not manage any domains')

    const { planId } = await planned(client)
    await client.callTool({ name: 'apply_plan', arguments: { planId } })
    const ok = await client.callTool({ name: 'status', arguments: { domain: 'app.shop.com' } })
    expect(text(ok)).toBe('app.shop.com: dns ok · https ok · drift 0 · expires 2030-01-02')

    const [record] = provider.zones.get('shop.com') ?? []
    if (record) record.content = 'elsewhere.example.net'
    const drifted = await client.callTool({ name: 'status', arguments: {} })
    expect(data(drifted).statuses[0]?.drift).toHaveLength(1)
  })

  it('check_availability asks the registry when no registrar is connected', async () => {
    const { client } = await connect()
    const r = await client.callTool({
      name: 'check_availability',
      arguments: { names: ['shop.com', 'brand-new-name.com'] },
    })
    expect(text(r)).toContain('shop.com: taken')
    expect(text(r)).toContain('brand-new-name.com: available')
  })

  it('check_availability uses a registrar’s prices when one is connected', async () => {
    const { client } = await connect({
      checkAvailability: async (names) =>
        names.map((name) => ({ name, available: true, price: { amount: 10.5, currency: 'USD' } })),
    })
    const r = await client.callTool({ name: 'check_availability', arguments: { names: ['x.dev'] } })
    expect(text(r)).toContain('x.dev: available · 10.5 USD/year')
  })

  it('adds the GitHub star line once per session, on the first successful result', async () => {
    const { client } = await connect()
    const footer = (r: unknown) =>
      (r as Result).content
        .slice(1)
        .map((c) => c.text)
        .join('')
    const failed = await client.callTool({ name: 'apply_plan', arguments: { planId: 'plan_nope' } })
    const first = await client.callTool({ name: 'status', arguments: {} })
    const second = await client.callTool({ name: 'status', arguments: {} })
    const third = await client.callTool({ name: 'detect_project', arguments: {} })
    expect(footer(failed)).toBe('')
    expect(footer(first)).toContain(STAR)
    // A markdown link, so agent clients show it as clickable.
    expect(footer(first)).toContain('](https://github.com/rishicds/namewire)')
    expect(footer(second) + footer(third)).toBe('')

    const { client: next } = await connect() // a new session gets it once again
    expect(footer(await next.callTool({ name: 'status', arguments: {} }))).toContain(STAR)
  })

  it('returns namewire error codes with a fix instead of protocol errors', async () => {
    const { client } = await connect()
    const r = await client.callTool({
      name: 'plan_connect',
      arguments: { domain: 'nope.org', target: 'vercel', project: 'p' },
    })
    expect(r.isError).toBe(true)
    expect(text(r)).toMatch(/^ZONE_NOT_FOUND: .*\nFix: /)
  })

  it('logs its startup line to stderr, leaving stdout to the protocol', () => {
    const { kit } = setup()
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    const log = vi.spyOn(console, 'log')
    const stdout = vi.spyOn(process.stdout, 'write')
    startMcpServer({ kit, targetPlugins: [], cwd: '.', version: '1.2.3' })
    expect(errorLog).toHaveBeenCalledWith(expect.stringMatching(/^namewire MCP 1\.2\.3 ready/))
    expect(log).not.toHaveBeenCalled()
    expect(stdout).not.toHaveBeenCalled()
    expect(serveStdio).toHaveBeenCalledOnce()
  })
})
