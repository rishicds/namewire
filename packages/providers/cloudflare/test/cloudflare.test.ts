import type { NamewireError } from '@rishicds/namewire-core'
import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import { batch, cloudflare, createCloudflareProvider, fromCloudflare, toCloudflare } from '../src/index.ts'

type Call = { method: string; url: URL; body: unknown; headers: Record<string, string> }
type Route = (call: Call) => [number, unknown] | undefined

function fakeFetch(route: Route) {
  const calls: Call[] = []
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const call = {
      method: init.method ?? 'GET',
      url: new URL(input),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      headers: init.headers as Record<string, string>,
    }
    calls.push(call)
    const [status, json] = route(call) ?? [
      404,
      { success: false, errors: [{ code: 7003, message: 'No route' }] },
    ]
    return new Response(JSON.stringify(json), { status })
  }) as typeof globalThis.fetch
  return { fetch, calls }
}

const ok = (result: unknown, total_pages = 1): [number, unknown] => [
  200,
  { success: true, errors: [], result, result_info: { total_pages } },
]
const zone = {
  id: 'z1',
  name: 'shop.com',
  name_servers: ['ada.ns.cloudflare.com', 'bob.ns.cloudflare.com'],
  account: { id: 'acc1' },
}

function provider(route: Route) {
  const f = fakeFetch((c) => (c.url.pathname.endsWith('/zones') ? ok([zone]) : route(c)))
  return { p: createCloudflareProvider({ token: 't0k', fetch: f.fetch, backoffMs: 0 }), calls: f.calls }
}

describe('record mapping', () => {
  it('reads Cloudflare records into the core model', () => {
    const rec = (r: { name: string; type: string; [k: string]: unknown }) => ({
      id: 'r',
      ttl: 1,
      content: '',
      ...r,
    })
    expect(
      fromCloudflare(rec({ name: 'shop.com', type: 'A', content: '192.0.2.1', proxied: true }), 'shop.com'),
    ).toEqual({
      id: 'r',
      name: 'shop.com',
      type: 'A',
      content: '192.0.2.1',
      proxied: true,
    })
    expect(
      fromCloudflare(
        rec({ name: 'shop.com', type: 'TXT', content: '"v=spf1 " "-all"', ttl: 300 }),
        'shop.com',
      ),
    ).toMatchObject({
      content: 'v=spf1 -all',
      ttl: 300,
    })
    expect(
      fromCloudflare(
        rec({ name: 'shop.com', type: 'MX', content: 'MX.Mail.com.', priority: 10 }),
        'shop.com',
      ),
    ).toMatchObject({
      content: 'mx.mail.com',
      priority: 10,
    })
    expect(
      fromCloudflare(
        rec({
          name: '_sip._tcp.shop.com',
          type: 'SRV',
          data: { priority: 5, weight: 10, port: 5060, target: 'sip.shop.com' },
        }),
        'shop.com',
      ),
    ).toMatchObject({ content: '10 5060 sip.shop.com', priority: 5 })
    expect(
      fromCloudflare(
        rec({ name: 'shop.com', type: 'CAA', data: { flags: 0, tag: 'issue', value: 'letsencrypt.org' } }),
        'shop.com',
      ),
    ).toMatchObject({ content: '0 issue "letsencrypt.org"' })
    expect(fromCloudflare(rec({ name: 'shop.com', type: 'HTTPS' }), 'shop.com')).toBeUndefined()
  })

  it('writes the core model in Cloudflare shape', () => {
    expect(toCloudflare({ name: 'shop.com', type: 'ALIAS', content: 'x.vercel.app' })).toEqual({
      name: 'shop.com',
      type: 'CNAME',
      ttl: 1,
      content: 'x.vercel.app',
    })
    expect(toCloudflare({ name: 'shop.com', type: 'TXT', content: 'say "hi"', ttl: 300 })).toMatchObject({
      content: '"say \\"hi\\""',
      ttl: 300,
    })
    expect(toCloudflare({ name: 'shop.com', type: 'TXT', content: 'a'.repeat(300) }).content).toBe(
      `"${'a'.repeat(255)}" "${'a'.repeat(45)}"`,
    )
    expect(
      toCloudflare({ name: 'shop.com', type: 'MX', content: 'mx.mail.com', priority: 10 }),
    ).toMatchObject({ priority: 10 })
    expect(toCloudflare({ name: 'app.shop.com', type: 'CNAME', content: 'x', proxied: true })).toMatchObject({
      proxied: true,
    })
    expect(
      toCloudflare({ name: 'shop.com', type: 'CAA', content: '0 issue "letsencrypt.org"' }),
    ).toMatchObject({
      data: { flags: 0, tag: 'issue', value: 'letsencrypt.org' },
    })
    expect(
      toCloudflare({ name: '_sip._tcp.shop.com', type: 'SRV', content: '10 5060 sip.shop.com', priority: 5 }),
    ).toMatchObject({
      data: { priority: 5, weight: 10, port: 5060, target: 'sip.shop.com' },
    })
  })

  it('builds one batch: deletes, patches, posts', () => {
    expect(
      batch([
        { action: 'delete', record: { id: 'a1', name: 'shop.com', type: 'A', content: '192.0.2.1' } },
        {
          action: 'update',
          from: { id: 'c1', name: 'www.shop.com', type: 'CNAME', content: 'old' },
          to: { name: 'www.shop.com', type: 'CNAME', content: 'new' },
        },
        { action: 'create', record: { name: 'shop.com', type: 'CNAME', content: 'x.vercel.app' } },
      ]),
    ).toEqual({
      deletes: [{ id: 'a1' }],
      patches: [{ id: 'c1', name: 'www.shop.com', type: 'CNAME', ttl: 1, content: 'new' }],
      posts: [{ name: 'shop.com', type: 'CNAME', ttl: 1, content: 'x.vercel.app' }],
    })
  })
})

describe('API calls', () => {
  it('pages through records, sends the bearer token and caches the zone id', async () => {
    const { p, calls } = provider((c) => {
      if (!c.url.pathname.endsWith('/zones/z1/dns_records')) return undefined
      const page = Number(c.url.searchParams.get('page'))
      const r = { id: `r${page}`, name: `p${page}.shop.com`, type: 'A', content: `192.0.2.${page}`, ttl: 1 }
      return ok([r], 2)
    })
    expect((await p.listDomains()).map((d) => d.name)).toEqual(['shop.com'])
    const records = await p.listRecords('shop.com')
    expect(records.map((r) => r.name)).toEqual(['p1.shop.com', 'p2.shop.com'])
    expect(calls[0]?.headers.authorization).toBe('Bearer t0k')
    expect(calls.filter((c) => c.url.pathname.endsWith('/zones'))).toHaveLength(1)
    expect(await p.getNameservers('shop.com')).toEqual(zone.name_servers)
  })

  it('posts writes to the batch endpoint and skips empty batches', async () => {
    const { p, calls } = provider((c) => (c.url.pathname.endsWith('/batch') ? ok({}) : undefined))
    await p.applyChanges('shop.com', [])
    await p.applyChanges('shop.com', [
      { action: 'create', record: { name: 'app.shop.com', type: 'A', content: '192.0.2.9' } },
    ])
    const writes = calls.filter((c) => c.method === 'POST')
    expect(writes).toHaveLength(1)
    expect(writes[0]?.url.pathname).toBe('/client/v4/zones/z1/dns_records/batch')
    expect(writes[0]?.body).toEqual({
      posts: [{ name: 'app.shop.com', type: 'A', ttl: 1, content: '192.0.2.9' }],
    })
  })

  it('checks availability through the account-scoped Registrar API', async () => {
    const { p, calls } = provider((c) =>
      c.url.pathname.endsWith('/registrar/domain-check')
        ? ok({
            domains: [
              {
                name: 'new.dev',
                registrable: true,
                tier: 'standard',
                pricing: { currency: 'USD', registration_cost: '10.11' },
              },
              { name: 'gold.dev', registrable: false, reason: 'domain_premium' },
            ],
          })
        : undefined,
    )
    expect(await p.checkAvailability?.(['new.dev', 'gold.dev'])).toEqual([
      { name: 'new.dev', available: true, premium: false, price: { amount: 10.11, currency: 'USD' } },
      { name: 'gold.dev', available: false, premium: true },
    ])
    expect(calls.at(-1)?.url.pathname).toBe('/client/v4/accounts/acc1/registrar/domain-check')
  })
})

describe('errors', () => {
  const fails = (status: number, errors: object[]) =>
    provider(() => [status, { success: false, errors }]).p.listRecords('shop.com')

  it('maps 401 and bad-token codes to AUTH_FAILED', async () => {
    await expect(fails(401, [{ code: 10000, message: 'Authentication error' }])).rejects.toMatchObject({
      code: 'AUTH_FAILED',
    })
    await expect(fails(400, [{ code: 6003, message: 'Invalid request headers' }])).rejects.toMatchObject({
      code: 'AUTH_FAILED',
    })
  })

  it('keeps the missing-permission fix on 403', async () => {
    const err: NamewireError = await fails(403, [{ code: 10000, message: 'Authentication error' }]).catch(
      (e) => e,
    )
    expect(err.code).toBe('AUTH_FAILED')
    expect(err.fix).toMatch(/lacks a permission/)
  })

  it('maps record clashes to CONFLICT and other 400s to VALIDATION', async () => {
    await expect(
      fails(400, [{ code: 81053, message: 'A record with that host already exists.' }]),
    ).rejects.toMatchObject({
      code: 'CONFLICT',
    })
    await expect(
      fails(400, [{ code: 9005, message: 'Content for A record is invalid.' }]),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
    })
  })

  it('reports an unknown zone as ZONE_NOT_FOUND', async () => {
    const f = fakeFetch(() => ok([]))
    const p = createCloudflareProvider({ token: 't', fetch: f.fetch, backoffMs: 0 })
    await expect(p.listRecords('nope.com')).rejects.toMatchObject({ code: 'ZONE_NOT_FOUND' })
  })

  it('refuses to start without a token', () => {
    expect(() => cloudflare.create({})).toThrow(expect.objectContaining({ code: 'NOT_CONFIGURED' }))
  })
})

const LIVE_TOKEN = process.env.NAMEWIRE_LIVE_CLOUDFLARE_TOKEN
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_CLOUDFLARE_ZONE

describe.skipIf(!LIVE_TOKEN || !LIVE_ZONE)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    await runProviderContract(cloudflare.create({ token: LIVE_TOKEN as string }), LIVE_ZONE as string)
  }, 60_000)
})
