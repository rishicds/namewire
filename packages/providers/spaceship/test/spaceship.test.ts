import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import { createSpaceshipProvider, fromSpaceship, spaceship, toSpaceship } from '../src/index.ts'

type Call = { method: string; url: URL; body: unknown; headers: Record<string, string> }
type Route = (call: Call) => [number, unknown] | undefined

function setup(route: Route) {
  const calls: Call[] = []
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const call = {
      method: init.method ?? 'GET',
      url: new URL(input),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      headers: init.headers as Record<string, string>,
    }
    calls.push(call)
    const [status, json] = route(call) ?? [404, { detail: 'Not found' }]
    return status === 204 ? new Response(null, { status }) : new Response(JSON.stringify(json), { status })
  }) as typeof globalThis.fetch
  return { p: createSpaceshipProvider({ apiKey: 'k1', apiSecret: 's1', fetch, backoffMs: 0 }), calls }
}

const item = (i: { type: string; name: string; [k: string]: unknown }) => ({
  ttl: 3600,
  group: { type: 'custom' },
  ...i,
})

describe('record mapping', () => {
  it('reads each type-specific field into the core model', () => {
    const z = 'shop.com'
    expect(fromSpaceship(item({ type: 'A', name: '@', address: '192.0.2.1' }), z)).toEqual({
      id: 'shop.com|A|192.0.2.1',
      name: 'shop.com',
      type: 'A',
      content: '192.0.2.1',
      ttl: 3600,
    })
    expect(fromSpaceship(item({ type: 'CNAME', name: 'www', cname: 'X.vercel.app' }), z)).toMatchObject({
      name: 'www.shop.com',
      content: 'x.vercel.app',
    })
    expect(fromSpaceship(item({ type: 'ALIAS', name: '@', aliasName: 'x.netlify.app' }), z)).toMatchObject({
      content: 'x.netlify.app',
    })
    expect(fromSpaceship(item({ type: 'TXT', name: '@', value: 'v=spf1 -all' }), z)).toMatchObject({
      content: 'v=spf1 -all',
    })
    expect(
      fromSpaceship(item({ type: 'MX', name: '@', exchange: 'mx.mail.com', preference: 10 }), z),
    ).toMatchObject({
      content: 'mx.mail.com',
      priority: 10,
    })
    expect(
      fromSpaceship(item({ type: 'CAA', name: '@', flag: 0, tag: 'issue', value: 'letsencrypt.org' }), z),
    ).toMatchObject({
      content: '0 issue "letsencrypt.org"',
    })
    expect(
      fromSpaceship(
        item({
          type: 'SRV',
          name: '@',
          service: '_sip',
          protocol: '_tcp',
          priority: 5,
          weight: 10,
          port: 5060,
          target: 'sip.shop.com',
        }),
        z,
      ),
    ).toMatchObject({ name: '_sip._tcp.shop.com', content: '10 5060 sip.shop.com', priority: 5 })
    expect(fromSpaceship(item({ type: 'HTTPS', name: '@' }), z)).toBeUndefined()
  })

  it('writes relative names, type-specific fields and a TTL Spaceship accepts', () => {
    const z = 'shop.com'
    expect(toSpaceship({ name: 'shop.com', type: 'A', content: '192.0.2.1', ttl: 30 }, z)).toEqual({
      type: 'A',
      name: '@',
      ttl: 60,
      address: '192.0.2.1',
    })
    expect(
      toSpaceship({ name: 'app.shop.com', type: 'CNAME', content: 'x.vercel.app', ttl: 86400 }, z),
    ).toEqual({
      type: 'CNAME',
      name: 'app',
      ttl: 3600,
      cname: 'x.vercel.app',
    })
    expect(
      toSpaceship({ name: 'shop.com', type: 'MX', content: 'mx.mail.com', priority: 10 }, z),
    ).toMatchObject({
      exchange: 'mx.mail.com',
      preference: 10,
    })
    expect(
      toSpaceship({ name: 'shop.com', type: 'CAA', content: '0 issue "letsencrypt.org"' }, z),
    ).toMatchObject({
      flag: 0,
      tag: 'issue',
      value: 'letsencrypt.org',
    })
    expect(
      toSpaceship(
        { name: '_sip._tcp.eu.shop.com', type: 'SRV', content: '10 5060 sip.shop.com', priority: 5 },
        z,
      ),
    ).toMatchObject({
      name: 'eu',
      service: '_sip',
      protocol: '_tcp',
      priority: 5,
      weight: 10,
      port: 5060,
      target: 'sip.shop.com',
    })
  })
})

describe('API calls', () => {
  it('sends key headers and pages records 500 at a time', async () => {
    const { p, calls } = setup((c) => {
      if (!c.url.pathname.endsWith('/v1/dns/records/shop.com')) return undefined
      const skip = Number(c.url.searchParams.get('skip'))
      const items = Array.from({ length: skip === 0 ? 500 : 3 }, (_, i) =>
        item({ type: 'A', name: `h${skip + i}`, address: '192.0.2.1' }),
      )
      return [200, { items, total: 503 }]
    })
    const records = await p.listRecords('shop.com')
    expect(records).toHaveLength(503)
    expect(calls.map((c) => c.url.searchParams.get('skip'))).toEqual(['0', '500'])
    expect(calls[0]?.url.searchParams.get('take')).toBe('500')
    expect(calls[0]?.headers).toMatchObject({ 'X-Api-Key': 'k1', 'X-Api-Secret': 's1' })
  })

  it('deletes then puts, never with force:true', async () => {
    const { p, calls } = setup(() => [204, null])
    await p.applyChanges('shop.com', [
      { action: 'delete', record: { name: 'shop.com', type: 'A', content: '192.0.2.1' } },
      {
        action: 'update',
        from: { name: 'www.shop.com', type: 'CNAME', content: 'old.host' },
        to: { name: 'www.shop.com', type: 'CNAME', content: 'new.host' },
      },
      {
        action: 'update',
        from: { name: 'shop.com', type: 'TXT', content: 'keep', ttl: 3600 },
        to: { name: 'shop.com', type: 'TXT', content: 'keep', ttl: 600 },
      },
      { action: 'create', record: { name: 'shop.com', type: 'ALIAS', content: 'x.vercel.app' } },
    ])
    expect(calls.map((c) => c.method)).toEqual(['DELETE', 'PUT'])
    expect(calls[0]?.body).toEqual([
      { type: 'A', name: '@', address: '192.0.2.1' },
      { type: 'CNAME', name: 'www', cname: 'old.host' },
    ])
    expect(calls[1]?.body).toEqual({
      force: false,
      items: [
        { type: 'CNAME', name: 'www', ttl: 3600, cname: 'new.host' },
        { type: 'TXT', name: '@', ttl: 600, value: 'keep' },
        { type: 'ALIAS', name: '@', ttl: 3600, aliasName: 'x.vercel.app' },
      ],
    })
    expect(JSON.stringify(calls.map((c) => c.body))).not.toContain('"force":true')
  })

  it('lists domains and reads nameservers', async () => {
    const { p } = setup((c) =>
      c.url.pathname.endsWith('/v1/domains')
        ? [200, { items: [{ name: 'shop.com', expirationDate: '2027-01-01T00:00:00Z' }], total: 1 }]
        : c.url.pathname.endsWith('/v1/domains/shop.com')
          ? [
              200,
              {
                name: 'shop.com',
                nameservers: { provider: 'basic', hosts: ['launch1.spaceship.net', 'launch2.spaceship.net'] },
              },
            ]
          : undefined,
    )
    expect(await p.listDomains()).toEqual([{ name: 'shop.com', expiresAt: '2027-01-01T00:00:00Z' }])
    expect(await p.getNameservers('shop.com')).toEqual(['launch1.spaceship.net', 'launch2.spaceship.net'])
  })
})

describe('errors', () => {
  const fails = (status: number, body: object) => setup(() => [status, body]).p.listRecords('shop.com')

  it('maps 401 to AUTH_FAILED and 403 to a missing-scope fix', async () => {
    await expect(fails(401, { detail: 'Unauthorized' })).rejects.toMatchObject({ code: 'AUTH_FAILED' })
    await expect(fails(403, { detail: 'Forbidden' })).rejects.toMatchObject({
      code: 'AUTH_FAILED',
      fix: expect.stringMatching(/dnsrecords:write/),
    })
  })

  it('maps 404 to ZONE_NOT_FOUND and 422 to VALIDATION with the field details', async () => {
    await expect(fails(404, { detail: 'Domain not found' })).rejects.toMatchObject({ code: 'ZONE_NOT_FOUND' })
    await expect(
      fails(422, { detail: 'Invalid', data: [{ field: 'items[0].name', details: 'Conflicts with CNAME' }] }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
      message: expect.stringContaining('items[0].name: Conflicts with CNAME'),
    })
  })

  it('refuses to start without both keys', () => {
    expect(() => spaceship.create({ apiKey: 'k' })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
  })
})

const LIVE_KEY = process.env.NAMEWIRE_LIVE_SPACESHIP_API_KEY
const LIVE_SECRET = process.env.NAMEWIRE_LIVE_SPACESHIP_API_SECRET
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_SPACESHIP_ZONE

describe.skipIf(!LIVE_KEY || !LIVE_SECRET || !LIVE_ZONE)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    await runProviderContract(
      spaceship.create({ apiKey: LIVE_KEY as string, apiSecret: LIVE_SECRET as string }),
      LIVE_ZONE as string,
    )
  }, 60_000)
})
