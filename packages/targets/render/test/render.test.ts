import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createRender, RENDER_APEX_IP, render } from '../src/index.ts'

type Route = { status?: number; body?: unknown }

/** A fetch that answers `METHOD /path` from a table and records every call. */
function fakeFetch(routes: Record<string, Route | (() => Route)>) {
  const calls: string[] = []
  const bodies: unknown[] = []
  const fn = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = new URL(String(input))
    const key = `${init?.method ?? 'GET'} ${url.pathname}`
    calls.push(`${key}${decodeURIComponent(url.search)}`)
    if (init?.body) bodies.push(JSON.parse(String(init.body)))
    const r = routes[key]
    const { status = 200, body } =
      typeof r === 'function'
        ? r()
        : (r ?? { status: 404, body: { id: 'not-found', message: 'not found', code: '' } })
    return new Response(body === undefined ? null : JSON.stringify(body), { status })
  }) as typeof fetch
  return Object.assign(fn, { calls, bodies })
}

const service = (over: object = {}) => ({
  id: 'srv-1',
  name: 'shop-app',
  type: 'web_service',
  serviceDetails: { url: 'https://shop-app-x1y2.onrender.com' },
  ...over,
})
const domain = (over: object = {}) => ({
  id: 'cdm-1',
  name: 'app.shop.com',
  domainType: 'subdomain',
  publicSuffix: 'com',
  redirectForName: '',
  verificationStatus: 'verified',
  createdAt: '2026-01-01T00:00:00Z',
  server: { id: 'srv-1', name: 'shop-app' },
  ...over,
})
const base = '/v1/services/srv-1'
const make = (f: typeof fetch) => createRender({ apiKey: 'rnd_key' }, { fetch: f, backoffMs: 0 })

describe('render detect', () => {
  it('reads the first service name from render.yaml', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'nw-render-'))
    await writeFile(
      join(dir, 'render.yaml'),
      'databases:\n  - name: shop-db\nservices:\n  - type: web\n    name: "shop-app"\n    runtime: node\n',
    )
    expect(await render.detect?.(dir)).toEqual({
      target: 'render',
      project: 'shop-app',
      confidence: 0.6,
      reason: 'render.yaml',
    })
  })

  it('returns null without render.yaml', async () => {
    expect(await render.detect?.(await mkdtemp(join(tmpdir(), 'nw-empty-')))).toBeNull()
  })
})

describe('render target', () => {
  it('needs an API key', () => {
    expect(() => createRender({})).toThrow(expect.objectContaining({ code: 'NOT_CONFIGURED' }))
  })

  it('inspect, not attached, subdomain: CNAME to the service onrender.com host', async () => {
    const f = fakeFetch({ [`GET ${base}`]: { body: service() } })
    expect(await make(f).inspect('srv-1', 'app.shop.com', 'shop.com')).toEqual({
      attached: false,
      records: [{ name: 'app.shop.com', type: 'CNAME', content: 'shop-app-x1y2.onrender.com' }],
      warnings: [],
    })
    expect(f.calls.every((c) => c.startsWith('GET'))).toBe(true)
  })

  it('inspect, attached, apex: A to the load balancer IP and a note about www', async () => {
    const f = fakeFetch({
      [`GET ${base}`]: { body: service() },
      [`GET ${base}/custom-domains/shop.com`]: { body: domain({ name: 'shop.com', domainType: 'apex' }) },
    })
    const inspection = await make(f).inspect('srv-1', 'shop.com', 'shop.com')
    expect(inspection.attached).toBe(true)
    expect(inspection.records).toEqual([{ name: 'shop.com', type: 'A', content: RENDER_APEX_IP }])
    expect(RENDER_APEX_IP).toBe('216.24.57.1')
    expect(inspection.warnings?.[0]).toContain('www.shop.com')
  })

  it('inspect, www subdomain: notes the root redirect', async () => {
    const f = fakeFetch({ [`GET ${base}`]: { body: service() } })
    const { warnings } = await make(f).inspect('srv-1', 'www.shop.com', 'shop.com')
    expect(warnings?.[0]).toContain('shop.com')
  })

  it('accepts a service name and looks up its ID', async () => {
    const f = fakeFetch({
      'GET /v1/services': {
        body: [
          { service: service({ id: 'srv-9', name: 'shop-app-old' }), cursor: 'a' },
          { service: service(), cursor: 'b' },
        ],
      },
    })
    const { records } = await make(f).inspect('shop-app', 'app.shop.com', 'shop.com')
    expect(records[0]?.content).toBe('shop-app-x1y2.onrender.com')
    expect(f.calls).toContain('GET /v1/services?name=shop-app&limit=100')
    expect(f.calls).toContain(`GET ${base}/custom-domains/app.shop.com`)
  })

  it('an unknown service name is a plain error', async () => {
    const f = fakeFetch({ 'GET /v1/services': { body: [] } })
    await expect(make(f).inspect('nope', 'app.shop.com', 'shop.com')).rejects.toMatchObject({
      code: 'PROVIDER_ERROR',
      fix: expect.stringContaining('srv-'),
    })
  })

  it('refuses services that cannot take a custom domain', async () => {
    const f = fakeFetch({
      [`GET ${base}`]: { body: service({ type: 'background_worker', serviceDetails: {} }) },
    })
    await expect(make(f).inspect('srv-1', 'app.shop.com', 'shop.com')).rejects.toMatchObject({
      code: 'VALIDATION',
    })
  })

  it('attach adds the domain by name', async () => {
    const f = fakeFetch({ [`POST ${base}/custom-domains`]: { status: 201, body: [domain()] } })
    await make(f).attach('srv-1', 'app.shop.com')
    expect(f.calls).toEqual([`POST ${base}/custom-domains`])
    expect(f.bodies).toEqual([{ name: 'app.shop.com' }])
  })

  it('attach maps "already on another service" to CONFLICT', async () => {
    const f = fakeFetch({
      [`POST ${base}/custom-domains`]: {
        status: 409,
        body: { id: 'conflict', message: 'custom domain already exists', code: '' },
      },
    })
    await expect(make(f).attach('srv-1', 'app.shop.com')).rejects.toMatchObject({
      code: 'CONFLICT',
      fix: expect.stringContaining('another Render service'),
    })
  })

  it('detach deletes the domain', async () => {
    const f = fakeFetch({ [`DELETE ${base}/custom-domains/app.shop.com`]: { status: 204 } })
    await make(f).detach?.('srv-1', 'app.shop.com')
    expect(f.calls).toEqual([`DELETE ${base}/custom-domains/app.shop.com`])
  })

  it('detach counts an already-removed domain as done', async () => {
    await expect(make(fakeFetch({})).detach?.('srv-1', 'app.shop.com')).resolves.toBeUndefined()
  })

  it('verify: pending (and asks Render to re-check) until verified, then live', async () => {
    let verificationStatus = 'unverified'
    const f = fakeFetch({
      [`GET ${base}/custom-domains/app.shop.com`]: () => ({ body: domain({ verificationStatus }) }),
      [`POST ${base}/custom-domains/app.shop.com/verify`]: { status: 202 },
    })
    const t = make(f)
    expect((await t.verify('srv-1', 'app.shop.com')).state).toBe('pending')
    expect(f.calls).toContain(`POST ${base}/custom-domains/app.shop.com/verify`)
    verificationStatus = 'verified'
    expect(await t.verify('srv-1', 'app.shop.com')).toEqual({ state: 'live' })
  })

  it('verify: error when the domain is not on the service', async () => {
    expect((await make(fakeFetch({})).verify('srv-1', 'app.shop.com')).state).toBe('error')
  })

  it.each([
    [401, 'AUTH_FAILED', 'namewire login'],
    [403, 'AUTH_FAILED', 'Services'],
    [402, 'PROVIDER_ERROR', 'payment'],
    [429, 'RATE_LIMITED', 'Wait'],
  ])('maps HTTP %i to %s', async (status, code, fix) => {
    const f = fakeFetch({ [`POST ${base}/custom-domains`]: { status, body: { message: 'no' } } })
    await expect(make(f).attach('srv-1', 'app.shop.com')).rejects.toMatchObject({
      code,
      fix: expect.stringContaining(fix),
    })
  })
})

const LIVE_KEY = process.env.NAMEWIRE_LIVE_RENDER_API_KEY
const LIVE_SERVICE = process.env.NAMEWIRE_LIVE_RENDER_SERVICE

// Read-only: inspects and verifies a name that is never attached, so it writes nothing.
describe.skipIf(!LIVE_KEY || !LIVE_SERVICE)('live contract', () => {
  const t = () => createRender({ apiKey: LIVE_KEY ?? '' })
  const name = 'namewire-live-check.example.com'

  it('inspect reads the service host', async () => {
    const inspection = await t().inspect(LIVE_SERVICE ?? '', name, 'example.com')
    expect(inspection.attached).toBe(false)
    expect(inspection.records).toEqual([
      { name, type: 'CNAME', content: expect.stringMatching(/\.onrender\.com$/) },
    ])
  })

  it('verify reports an unattached name as an error', async () => {
    expect((await t().verify(LIVE_SERVICE ?? '', name)).state).toBe('error')
  })
})
