import type { NamewireError } from '@rishicds/namewire-core'
import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import { createGoDaddyProvider, fromGoDaddy, godaddy, toGoDaddy } from '../src/index.ts'

type Call = { method: string; url: URL; body: unknown; headers: Record<string, string> }
type Route = (call: Call) => [number, unknown] | undefined

const BASE = 'https://api.godaddy.com/v3/domains/'

function setup(route: Route, environment?: 'ote', shopperId?: string) {
  const calls: Call[] = []
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const call = {
      method: init.method ?? 'GET',
      url: new URL(input),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      headers: init.headers as Record<string, string>,
    }
    calls.push(call)
    const [status, json] = route(call) ?? [404, { code: 'NOT_FOUND', message: 'No route' }]
    return new Response(json === undefined ? null : JSON.stringify(json), { status })
  }) as typeof globalThis.fetch
  const p = createGoDaddyProvider({
    token: 'pat1',
    fetch,
    backoffMs: 0,
    ...(environment && { environment }),
    ...(shopperId && { shopperId }),
  })
  return { p, calls, path: (c: Call | undefined) => c && `${c.method} ${c.url.href.replace(BASE, '')}` }
}

const domain = (nameServers = ['ns51.domaincontrol.com', 'ns52.domaincontrol.com']) => ({
  domain: 'rishipaul.com',
  status: 'ACTIVE',
  expiresAt: '2027-01-01T00:00:00Z',
  createdAt: '2020-01-01T00:00:00Z',
  autoRenew: true,
  privacy: true,
  nameServers,
})
const records = (items: object[], next?: string) => ({
  items,
  links: next ? [{ rel: 'next', href: next }] : [{ rel: 'self', href: 'x' }],
})

describe('record mapping', () => {
  const zone = 'rishipaul.com'
  it('reads relative names, @ and per-type fields into the core model', () => {
    expect(fromGoDaddy({ recordId: 'r1', name: '@', type: 'A', data: '192.0.2.1', ttl: 600 }, zone)).toEqual({
      id: 'r1',
      name: 'rishipaul.com',
      type: 'A',
      content: '192.0.2.1',
      ttl: 600,
    })
    expect(
      fromGoDaddy(
        { recordId: 'r2', name: '@', type: 'MX', data: 'mx.mail.com.', ttl: 3600, priority: 10 },
        zone,
      ),
    ).toMatchObject({ content: 'mx.mail.com', priority: 10 })
    expect(fromGoDaddy({ name: 'www', type: 'CNAME', data: 'x.vercel.app.', ttl: 3600 }, zone)).toMatchObject(
      {
        name: 'www.rishipaul.com',
        content: 'x.vercel.app',
      },
    )
    expect(fromGoDaddy({ name: '@', type: 'TXT', data: 'v=spf1 -all' }, zone)).toMatchObject({
      content: 'v=spf1 -all',
    })
    expect(
      fromGoDaddy({ name: '@', type: 'CAA', data: 'letsencrypt.org', flag: 0, tag: 'issue' }, zone),
    ).toMatchObject({ content: '0 issue "letsencrypt.org"' })
    expect(
      fromGoDaddy(
        {
          name: '@',
          type: 'SRV',
          data: 'sip.host.com',
          service: '_sip',
          protocol: '_tcp',
          priority: 1,
          weight: 5,
          port: 5060,
        },
        zone,
      ),
    ).toMatchObject({ name: '_sip._tcp.rishipaul.com', content: '5 5060 sip.host.com', priority: 1 })
    expect(fromGoDaddy({ name: '@', type: 'SOA', data: 'ns.domaincontrol.com' }, zone)).toBeUndefined()
  })

  it('writes @ for the apex, raises TTLs to 600 and keeps TXT values as they are', () => {
    expect(toGoDaddy({ name: zone, type: 'A', content: '192.0.2.1', ttl: 60 }, zone)).toEqual({
      name: '@',
      type: 'A',
      data: '192.0.2.1',
      ttl: 600,
    })
    expect(
      toGoDaddy({ name: 'a.b.rishipaul.com', type: 'TXT', content: 'v=spf1 include:x -all' }, zone),
    ).toEqual({
      name: 'a.b',
      type: 'TXT',
      data: 'v=spf1 include:x -all',
      ttl: 3600,
    })
    expect(toGoDaddy({ name: zone, type: 'MX', content: 'mx.mail.com', priority: 10 }, zone)).toMatchObject({
      priority: 10,
    })
    expect(toGoDaddy({ name: zone, type: 'CAA', content: '0 issue "letsencrypt.org"' }, zone)).toMatchObject({
      data: 'letsencrypt.org',
      flag: 0,
      tag: 'issue',
    })
    expect(
      toGoDaddy({ name: `_sip._tcp.${zone}`, type: 'SRV', content: '5 5060 sip.host.com' }, zone),
    ).toMatchObject({
      name: '@',
      service: '_sip',
      protocol: '_tcp',
      data: 'sip.host.com',
      weight: 5,
      port: 5060,
    })
  })

  it('refuses ALIAS, which GoDaddy does not have', () => {
    expect(() => toGoDaddy({ name: zone, type: 'ALIAS', content: 'x.vercel.app' }, zone)).toThrow(
      expect.objectContaining({ code: 'VALIDATION' }),
    )
  })
})

describe('API calls', () => {
  it('sends the PAT as a bearer token and follows next links', async () => {
    const { p, calls } = setup((c) => {
      if (!c.url.pathname.endsWith('/domain-names')) return undefined
      return c.url.searchParams.get('pageToken')
        ? [200, { items: [{ ...domain(), domain: 'b.com' }], links: [] }]
        : [200, { items: [domain()], links: [{ rel: 'next', href: `${BASE}domain-names?pageToken=abc` }] }]
    })
    expect(await p.listDomains()).toEqual([
      { name: 'rishipaul.com', expiresAt: '2027-01-01T00:00:00Z' },
      { name: 'b.com', expiresAt: '2027-01-01T00:00:00Z' },
    ])
    expect(calls[0]?.headers.authorization).toBe('Bearer pat1')
    expect(calls[0]?.url.searchParams.get('pageSize')).toBe('200')
  })

  it('pages records 100 at a time', async () => {
    const { p, path, calls } = setup((c) => {
      if (c.url.pathname.endsWith('/domain-names/rishipaul.com')) return [200, domain()]
      if (!c.url.pathname.endsWith('/dns-records')) return undefined
      return c.url.searchParams.get('page') === '2'
        ? [200, records([{ recordId: 'r2', name: 'www', type: 'CNAME', data: 'x.vercel.app', ttl: 600 }])]
        : [
            200,
            records(
              [{ recordId: 'r1', name: '@', type: 'A', data: '192.0.2.1', ttl: 600 }],
              `${BASE}zones/rishipaul.com/dns-records?page=2&pageSize=100`,
            ),
          ]
    })
    expect((await p.listRecords('rishipaul.com')).map((r) => r.id)).toEqual(['r1', 'r2'])
    expect(path(calls[1])).toBe('GET zones/rishipaul.com/dns-records?pageSize=100')
  })

  it('uses the OTE test API when asked', async () => {
    const { p, calls } = setup(() => [200, { items: [], links: [] }], 'ote')
    await p.listDomains()
    expect(calls[0]?.url.origin).toBe('https://api.ote-godaddy.com')
  })

  it('refuses to read a zone whose nameservers are not GoDaddy', async () => {
    const { p, calls } = setup((c) =>
      c.url.pathname.endsWith('/domain-names/rishipaul.com')
        ? [200, domain(['ada.ns.cloudflare.com', 'bob.ns.cloudflare.com'])]
        : undefined,
    )
    const err: NamewireError = await p.listRecords('rishipaul.com').catch((e) => e)
    expect(err.code).toBe('ZONE_NOT_FOUND')
    expect(err.message).toMatch(/cloudflare/)
    expect(calls).toHaveLength(1)
  })

  it('creates, replaces and deletes one record at a time by ID, without retrying writes', async () => {
    const { p, calls, path } = setup(() => [200, {}])
    await p.applyChanges('rishipaul.com', [
      { action: 'delete', record: { id: 'r1', name: 'rishipaul.com', type: 'A', content: '192.0.2.1' } },
      {
        action: 'update',
        from: { id: 'r2', name: 'www.rishipaul.com', type: 'CNAME', content: 'old.app' },
        to: { name: 'www.rishipaul.com', type: 'CNAME', content: 'new.app', ttl: 600 },
      },
      { action: 'create', record: { name: 'rishipaul.com', type: 'A', content: '76.76.21.21', ttl: 600 } },
    ])
    expect(calls.map(path)).toEqual([
      'DELETE zones/rishipaul.com/dns-records/r1',
      'PUT zones/rishipaul.com/dns-records/r2',
      'POST zones/rishipaul.com/dns-records',
    ])
    expect(calls[1]?.body).toEqual({ name: 'www', type: 'CNAME', data: 'new.app', ttl: 600 })
    expect(calls[2]?.body).toEqual({ name: '@', type: 'A', data: '76.76.21.21', ttl: 600 })

    const failing = setup(() => [503, { code: 'UNAVAILABLE' }])
    await expect(
      failing.p.applyChanges('rishipaul.com', [
        { action: 'create', record: { name: 'rishipaul.com', type: 'A', content: '1.1.1.1' } },
      ]),
    ).rejects.toMatchObject({ code: 'PROVIDER_ERROR' })
    expect(failing.calls).toHaveLength(1)
  })

  it('updates one TXT value at a name without touching its siblings', async () => {
    const { p, calls, path } = setup(() => [200, {}])
    await p.applyChanges('rishipaul.com', [
      {
        action: 'update',
        from: { id: 't2', name: 'rishipaul.com', type: 'TXT', content: 'vercel-verify=old' },
        to: { name: 'rishipaul.com', type: 'TXT', content: 'vercel-verify=new' },
      },
    ])
    // The sibling TXT records (SPF, Google verification…) have their own IDs and are never sent.
    expect(calls.map(path)).toEqual(['PUT zones/rishipaul.com/dns-records/t2'])
    expect(calls[0]?.body).toMatchObject({ name: '@', type: 'TXT', data: 'vercel-verify=new' })
  })

  it('deletes one value of a multi-value set and nothing else', async () => {
    const { p, calls, path } = setup(() => [204, undefined])
    await p.applyChanges('rishipaul.com', [
      { action: 'delete', record: { id: 'a2', name: 'rishipaul.com', type: 'A', content: '192.0.2.2' } },
    ])
    // The other A record at the apex (192.0.2.1) is never sent, so it survives.
    expect(calls.map(path)).toEqual(['DELETE zones/rishipaul.com/dns-records/a2'])
  })

  it('reports a record deleted since planning as a stale plan', async () => {
    const { p } = setup(() => [404, { code: 'NOT_FOUND', message: 'Record not found' }])
    await expect(
      p.applyChanges('rishipaul.com', [
        { action: 'delete', record: { id: 'gone', name: 'rishipaul.com', type: 'A', content: '192.0.2.1' } },
      ]),
    ).rejects.toMatchObject({ code: 'STALE_PLAN' })
  })

  it('reads nameservers from the domain details', async () => {
    const { p } = setup((c) =>
      c.url.pathname.endsWith('/domain-names/rishipaul.com') ? [200, domain()] : undefined,
    )
    expect(await p.getNameservers('rishipaul.com')).toEqual([
      'ns51.domaincontrol.com',
      'ns52.domaincontrol.com',
    ])
  })
})

describe('errors', () => {
  const fails = (status: number, body?: object) => setup(() => [status, body]).p.listDomains()

  it('maps 401 to AUTH_FAILED and points at the PAT page', async () => {
    const err: NamewireError = await fails(401, {
      code: 'UNABLE_TO_AUTHENTICATE',
      message: 'Unauthorized',
    }).catch((e) => e)
    expect(err.code).toBe('AUTH_FAILED')
    expect(err.fix).toMatch(/personal-access-token/)
  })

  it('maps an ineligible account to API_ACCESS_DISABLED with the real criteria', async () => {
    const err: NamewireError = await fails(403, { code: 'ACCOUNT_NOT_ELIGIBLE', message: 'Forbidden' }).catch(
      (e) => e,
    )
    expect(err.code).toBe('API_ACCESS_DISABLED')
    expect(err.fix).toMatch(/at least one domain/)
    // v1 used ACCESS_DENIED; the v3 schema names the field `name`.
    await expect(fails(403, { name: 'ACCESS_DENIED', message: 'Not allowed' })).rejects.toMatchObject({
      code: 'API_ACCESS_DISABLED',
    })
  })

  it('maps a 403 for a missing scope to AUTH_FAILED with the scopes to tick', async () => {
    const err: NamewireError = await fails(403, { code: 'INSUFFICIENT_SCOPE' }).catch((e) => e)
    expect(err.code).toBe('AUTH_FAILED')
    expect(err.fix).toMatch(/domains\.dns:update/)
  })

  it('maps not found, conflicts, validation and rate limits', async () => {
    await expect(fails(404, { code: 'NOT_FOUND' })).rejects.toMatchObject({ code: 'ZONE_NOT_FOUND' })
    await expect(fails(409, { code: 'dns_record_not_mutable' })).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(
      fails(422, { code: 'VALIDATION_ERROR', message: 'CNAME not allowed at apex' }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
    })
    // GoDaddy answers 429 with no body; reads retry first, then give up.
    await expect(fails(429)).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })

  it('refuses to start without a token or with an unknown environment', () => {
    expect(() => godaddy.create({})).toThrow(expect.objectContaining({ code: 'NOT_CONFIGURED' }))
    expect(() => godaddy.create({ token: 't', environment: 'staging' })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
    expect(godaddy.id).toBe('godaddy')
  })
})

const LIVE_TOKEN = process.env.NAMEWIRE_LIVE_GODADDY_TOKEN
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_GODADDY_ZONE
const LIVE_ENV = process.env.NAMEWIRE_LIVE_GODADDY_ENVIRONMENT

describe.skipIf(!LIVE_TOKEN || !LIVE_ZONE)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    await runProviderContract(
      godaddy.create({ token: LIVE_TOKEN as string, ...(LIVE_ENV && { environment: LIVE_ENV }) }),
      LIVE_ZONE as string,
    )
  }, 120_000)
})

describe('forwarding the root domain', () => {
  const FWD = 'https://api.godaddy.com/v2/customers/cust-uuid/domains/forwards/rishipaul.com'
  const shopper = (c: Call): [number, unknown] | undefined =>
    c.url.href === 'https://api.godaddy.com/v1/shoppers/123456789?includes=customerId'
      ? [200, { shopperId: '123456789', customerId: 'cust-uuid' }]
      : undefined

  it('reads, sets and removes a 301 through the v2 API, looking the customer ID up once', async () => {
    let rule: unknown
    const forwards: Route = (c) => {
      if (!c.url.href.startsWith(FWD)) return undefined
      if (c.method === 'GET')
        return rule ? [200, [rule]] : [404, { code: 'NOT_FOUND', message: 'No forwarding' }]
      rule = c.method === 'PUT' ? c.body : undefined
      return [204, undefined]
    }
    const { p, calls } = setup((c) => shopper(c) ?? forwards(c), undefined, '123456789')
    expect(await p.getForward?.('rishipaul.com')).toBeUndefined()
    await p.setForward?.('rishipaul.com', 'rishipaul.com', 'https://www.rishipaul.com/')
    expect(rule).toEqual({
      fqdn: 'rishipaul.com',
      type: 'REDIRECT_PERMANENT',
      url: 'https://www.rishipaul.com/',
    })
    expect(await p.getForward?.('rishipaul.com')).toBe('https://www.rishipaul.com/')
    await p.setForward?.('rishipaul.com', 'rishipaul.com', null)
    expect(calls.filter((c) => c.url.pathname.startsWith('/v1/shoppers'))).toHaveLength(1)
    expect(calls.map((c) => c.method)).toEqual(['GET', 'GET', 'PUT', 'GET', 'DELETE'])
  })

  it('reads the single-object shape the guide shows too', async () => {
    const { p } = setup(
      (c) =>
        shopper(c) ?? [200, { fqdn: 'rishipaul.com', type: 'REDIRECT_PERMANENT', url: 'https://x.com/' }],
      undefined,
      '123456789',
    )
    expect(await p.getForward?.('rishipaul.com')).toBe('https://x.com/')
  })

  it('asks for the customer number when it was not given', async () => {
    const { p, calls } = setup(() => undefined)
    const err = (await p.getForward?.('rishipaul.com').catch((e) => e)) as NamewireError
    expect(err.code).toBe('NOT_CONFIGURED')
    expect(err.fix).toMatch(/customer number/i)
    expect(calls).toHaveLength(0)
  })
})
