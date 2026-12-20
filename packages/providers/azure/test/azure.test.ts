import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import { API_VERSION, azure, azureError, createAzureProvider, fromAzure, tokenError } from '../src/index.ts'

const SUB = 'sub-1'
const ZONES = `/subscriptions/${SUB}/providers/Microsoft.Network/dnszones`
const ZONE_ID = `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/rishipaul.com`
const BASE = `/subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/rishipaul.com`

type Call = { method: string; url: URL; headers: Record<string, string>; body?: unknown }
type Route = (call: Call) => [number, unknown?] | undefined

function setup(route: Route, opts: { accessToken?: string; now?: () => number } = {}) {
  const calls: Call[] = []
  const fetch = (async (input: URL | string, init: RequestInit = {}) => {
    const url = new URL(String(input))
    const raw = init.body === undefined ? undefined : String(init.body)
    const call: Call = {
      method: init.method ?? 'GET',
      url,
      headers: (init.headers ?? {}) as Record<string, string>,
      body: raw === undefined ? undefined : url.host.startsWith('login') ? raw : JSON.parse(raw),
    }
    calls.push(call)
    if (url.host === 'login.microsoftonline.com')
      return Response.json({ token_type: 'Bearer', expires_in: 3599, access_token: 'tok-1' })
    const [status, json] = route(call) ?? [404, { error: { code: 'NotFound', message: 'No route' } }]
    return new Response(json === undefined ? null : JSON.stringify(json), { status })
  }) as typeof globalThis.fetch
  const p = createAzureProvider({
    subscriptionId: SUB,
    tenantId: 'tenant-1',
    clientId: 'client-1',
    clientSecret: 's3cret+/=',
    fetch,
    backoffMs: 0,
    ...opts,
  })
  return { p, calls, arm: () => calls.filter((c) => c.url.host === 'management.azure.com') }
}

const zone = (rg = 'rg1', name = 'rishipaul.com') => ({
  id: `/subscriptions/${SUB}/resourceGroups/${rg}/providers/Microsoft.Network/dnsZones/${name}`,
  name,
  type: 'Microsoft.Network/dnsZones',
  properties: { nameServers: ['ns1-01.azure-dns.com.', 'ns2-01.azure-dns.net.'] },
})

const set = (type: string, name: string, properties: object, etag = 'etag-1') => ({
  id: `${ZONE_ID}/${type}/${name}`,
  etag,
  name,
  type: `Microsoft.Network/dnszones/${type}`,
  properties: { TTL: 3600, ...properties },
})

/** A tiny in-memory Azure: one zone, record sets keyed `TYPE/name`, ETags bumped on every write. */
function fakeAzure(initial: Record<string, ReturnType<typeof set>>) {
  const sets = new Map(Object.entries(initial))
  let n = 1
  const route: Route = (c) => {
    const path = c.url.pathname
    if (path === ZONES) return [200, { value: [zone()] }]
    if (path === `${BASE}/all`) return [200, { value: [...sets.values()] }]
    const m = new RegExp(`^${BASE}/([A-Z]+)/(.+)$`).exec(path)
    if (!m) return undefined
    const key = `${m[1]}/${decodeURIComponent(m[2] as string)}`
    const cur = sets.get(key)
    if (c.method === 'GET') return cur ? [200, cur] : [404, { error: { code: 'NotFound', message: 'gone' } }]
    const ifMatch = c.headers['if-match']
    const ifNone = c.headers['if-none-match']
    if ((ifMatch && cur?.etag !== ifMatch) || (ifNone === '*' && cur))
      return [412, { error: { code: 'PreconditionFailed', message: 'etag mismatch' } }]
    if (c.method === 'DELETE') {
      sets.delete(key)
      return [200]
    }
    const body = c.body as { properties: object }
    const next = set(m[1] as string, decodeURIComponent(m[2] as string), body.properties, `etag-${++n}`)
    sets.set(key, next)
    return [cur ? 200 : 201, next]
  }
  return { sets, route }
}

describe('token', () => {
  it('requests a client-credentials token for ARM and caches it until near expiry', async () => {
    let t = 0
    const { p, calls } = setup(() => [200, { value: [zone()] }], { now: () => t })
    await p.listDomains()
    await p.listDomains()
    const login = calls.filter((c) => c.url.host === 'login.microsoftonline.com')
    expect(login).toHaveLength(1)
    expect(login[0]?.url.pathname).toBe('/tenant-1/oauth2/v2.0/token')
    const form = new URLSearchParams(login[0]?.body as string)
    expect(Object.fromEntries(form)).toEqual({
      grant_type: 'client_credentials',
      client_id: 'client-1',
      client_secret: 's3cret+/=',
      scope: 'https://management.azure.com/.default',
    })
    expect(login[0]?.headers['content-type']).toBe('application/x-www-form-urlencoded')
    const armCall = calls.find((c) => c.url.host === 'management.azure.com')
    expect(armCall?.headers.authorization).toBe('Bearer tok-1')
    expect(armCall?.url.searchParams.get('api-version')).toBe(API_VERSION)

    t = 3599_000 - 30_000 // inside the refresh window
    await p.listDomains()
    expect(calls.filter((c) => c.url.host === 'login.microsoftonline.com')).toHaveLength(2)
  })

  it('uses a raw access token without signing in', async () => {
    const { p, calls } = setup(() => [200, { value: [] }], { accessToken: 'raw' })
    await p.listDomains()
    expect(calls.every((c) => c.url.host === 'management.azure.com')).toBe(true)
    expect(calls[0]?.headers.authorization).toBe('Bearer raw')
  })
})

describe('zones', () => {
  it('follows nextLink and takes the resource group from the zone id', async () => {
    const next = `https://management.azure.com${ZONES}?api-version=${API_VERSION}&$skipToken=abc`
    const { p, arm } = setup((c) => {
      if (c.url.pathname === ZONES && c.url.searchParams.get('$skipToken') === 'abc')
        return [200, { value: [zone('rg1', 'rishipaul.com')] }]
      if (c.url.pathname === ZONES) return [200, { value: [zone('rg9', 'other.com')], nextLink: next }]
      if (c.url.pathname === `${BASE}/all`) return [200, { value: [] }]
      return undefined
    })
    expect(await p.listDomains()).toEqual([{ name: 'other.com' }, { name: 'rishipaul.com' }])
    await p.listRecords('rishipaul.com')
    expect(arm().at(-1)?.url.pathname).toBe(`${BASE}/all`)
    expect(await p.getNameservers('rishipaul.com')).toEqual(['ns1-01.azure-dns.com', 'ns2-01.azure-dns.net'])
  })

  it('fails clearly when two resource groups hold the same zone name', async () => {
    const { p } = setup(() => [200, { value: [zone('rg1'), zone('rg2')] }])
    await expect(p.listRecords('rishipaul.com')).rejects.toMatchObject({
      code: 'CONFLICT',
      message: expect.stringContaining('rg1, rg2'),
      fix: expect.stringContaining('AZURE_RESOURCE_GROUP'),
    })
  })

  it('pages record sets and maps every type, alias sets as ALIAS', async () => {
    const next = `https://management.azure.com${BASE}/all?api-version=${API_VERSION}&$skipToken=p2`
    const { p } = setup((c) => {
      if (c.url.pathname === ZONES) return [200, { value: [zone()] }]
      if (c.url.searchParams.get('$skipToken') === 'p2')
        return [200, { value: [set('TXT', '@', { TXTRecords: [{ value: ['v=spf1 ', '-all'] }] })] }]
      if (c.url.pathname === `${BASE}/all`)
        return [
          200,
          {
            nextLink: next,
            value: [
              set('A', 'www', { ARecords: [{ ipv4Address: '192.0.2.1' }, { ipv4Address: '192.0.2.2' }] }),
              set('MX', '@', { MXRecords: [{ preference: 10, exchange: 'mx.rishipaul.com.' }] }),
              set('CAA', '@', { caaRecords: [{ flags: 0, tag: 'issue', value: 'letsencrypt.org' }] }),
              set('A', 'app', { targetResource: { id: '/subscriptions/x/publicIPAddresses/ip1' } }),
              set('SOA', '@', { SOARecord: { host: 'ns1-01.azure-dns.com.' } }),
            ],
          },
        ]
      return undefined
    })
    const records = await p.listRecords('rishipaul.com')
    expect(records.map((r) => `${r.name} ${r.type} ${r.content}`)).toEqual([
      'www.rishipaul.com A 192.0.2.1',
      'www.rishipaul.com A 192.0.2.2',
      'rishipaul.com MX mx.rishipaul.com',
      'rishipaul.com CAA 0 issue "letsencrypt.org"',
      'app.rishipaul.com ALIAS /subscriptions/x/publicipaddresses/ip1',
      'rishipaul.com TXT v=spf1 -all',
    ])
    expect(records[0]).toMatchObject({ id: 'A/www', ttl: 3600 })
    expect(records[2]).toMatchObject({ priority: 10 })
  })
})

describe('writes', () => {
  const live = () =>
    fakeAzure({
      'A/www': set('A', 'www', { ARecords: [{ ipv4Address: '192.0.2.1' }, { ipv4Address: '192.0.2.2' }] }),
      'TXT/@': set('TXT', '@', { TXTRecords: [{ value: ['v=spf1 -all'] }], metadata: { owner: 'ops' } }),
    })

  it('PUTs exactly the named set with siblings kept, If-Match on the read ETag, then re-reads', async () => {
    const az = live()
    const { p, arm } = setup(az.route)
    await p.applyChanges('rishipaul.com', [
      {
        action: 'update',
        from: { name: 'www.rishipaul.com', type: 'A', content: '192.0.2.1' },
        to: { name: 'www.rishipaul.com', type: 'A', content: '203.0.113.9', ttl: 300 },
      },
      { action: 'create', record: { name: 'rishipaul.com', type: 'TXT', content: 'verify=abc', ttl: 300 } },
    ])
    const writes = arm().filter((c) => c.method !== 'GET')
    expect(writes.map((c) => `${c.method} ${c.url.pathname.replace(BASE, '')}`)).toEqual([
      'PUT /A/www',
      'PUT /TXT/%40',
    ])
    expect(writes[0]?.headers['if-match']).toBe('etag-1')
    expect(writes[0]?.body).toEqual({
      properties: { TTL: 3600, ARecords: [{ ipv4Address: '192.0.2.2' }, { ipv4Address: '203.0.113.9' }] },
    })
    // Sibling kept, metadata kept, and the TTL of a set with siblings is left alone.
    expect(writes[1]?.body).toEqual({
      properties: {
        TTL: 3600,
        metadata: { owner: 'ops' },
        TXTRecords: [{ value: ['v=spf1 -all'] }, { value: ['verify=abc'] }],
      },
    })
    // Every write is followed by a read of the same set.
    expect(
      arm()
        .slice(-2)
        .every((c) => c.method === 'GET'),
    ).toBe(true)
  })

  it('creates a new set with If-None-Match and deletes a set only when its last value goes', async () => {
    const az = fakeAzure({
      'CNAME/blog': set('CNAME', 'blog', { CNAMERecord: { cname: 'old.example.net' } }),
    })
    const { p, arm } = setup(az.route)
    await p.applyChanges('rishipaul.com', [
      { action: 'delete', record: { name: 'blog.rishipaul.com', type: 'CNAME', content: 'old.example.net' } },
      { action: 'create', record: { name: 'blog.rishipaul.com', type: 'A', content: '192.0.2.7', ttl: 300 } },
    ])
    const writes = arm().filter((c) => c.method !== 'GET')
    expect(writes.map((c) => c.method)).toEqual(['DELETE', 'PUT'])
    expect(writes[0]?.headers['if-match']).toBe('etag-1')
    expect(writes[1]?.headers['if-none-match']).toBe('*')
    expect(writes[1]?.body).toEqual({ properties: { TTL: 300, ARecords: [{ ipv4Address: '192.0.2.7' }] } })
    expect([...az.sets.keys()]).toEqual(['A/blog'])
  })

  it('removes one value from a multi-value set with PUT, not DELETE', async () => {
    const az = live()
    const { p, arm } = setup(az.route)
    await p.applyChanges('rishipaul.com', [
      { action: 'delete', record: { name: 'www.rishipaul.com', type: 'A', content: '192.0.2.1' } },
    ])
    const writes = arm().filter((c) => c.method !== 'GET')
    expect(writes.map((c) => c.method)).toEqual(['PUT'])
    expect(writes[0]?.body).toMatchObject({ properties: { ARecords: [{ ipv4Address: '192.0.2.2' }] } })
  })

  it('maps a 412 from a concurrent edit to STALE_PLAN and writes nothing else', async () => {
    const az = live()
    const route: Route = (c) => {
      // Someone edits www between namewire's read and its PUT.
      if (c.method === 'PUT')
        az.sets.set('A/www', { ...(az.sets.get('A/www') as ReturnType<typeof set>), etag: 'x' })
      return az.route(c)
    }
    const { p } = setup(route)
    await expect(
      p.applyChanges('rishipaul.com', [
        { action: 'create', record: { name: 'www.rishipaul.com', type: 'A', content: '192.0.2.3' } },
      ]),
    ).rejects.toMatchObject({ code: 'STALE_PLAN', fix: expect.stringContaining('new plan') })
  })

  it('refuses before writing when a value the plan names is gone', async () => {
    const az = live()
    const { p, arm } = setup(az.route)
    await expect(
      p.applyChanges('rishipaul.com', [
        { action: 'delete', record: { name: 'www.rishipaul.com', type: 'A', content: '198.51.100.1' } },
      ]),
    ).rejects.toMatchObject({ code: 'STALE_PLAN' })
    expect(arm().filter((c) => c.method !== 'GET')).toEqual([])
  })

  it('never modifies alias record sets, at plan time or apply time', async () => {
    const az = fakeAzure({
      'A/@': set('A', '@', { targetResource: { id: '/subscriptions/x/frontDoors/fd' } }),
    })
    const { p, arm } = setup(az.route)
    const create = [
      {
        action: 'create' as const,
        record: { name: 'rishipaul.com', type: 'A' as const, content: '192.0.2.1' },
      },
    ]
    await expect(p.validateChanges?.('rishipaul.com', create)).rejects.toMatchObject({
      code: 'CONFLICT',
      message: expect.stringContaining('alias'),
    })
    await expect(p.applyChanges('rishipaul.com', create)).rejects.toMatchObject({ code: 'CONFLICT' })
    const [alias] = await p.listRecords('rishipaul.com')
    await expect(
      p.applyChanges('rishipaul.com', [{ action: 'delete', record: alias as never }]),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(arm().filter((c) => c.method !== 'GET')).toEqual([])
  })

  it('fails when the re-read does not match what was written', async () => {
    const az = live()
    const route: Route = (c) => {
      const res = az.route(c)
      if (c.method === 'PUT') az.sets.delete('A/www') // the write vanished
      return res
    }
    const { p } = setup(route)
    await expect(
      p.applyChanges('rishipaul.com', [
        { action: 'create', record: { name: 'www.rishipaul.com', type: 'A', content: '192.0.2.3' } },
      ]),
    ).rejects.toMatchObject({ code: 'PROVIDER_ERROR' })
  })
})

describe('errors', () => {
  it('maps sign-in failures to plain fixes', () => {
    const aad = (code: number) =>
      tokenError(401, { error: 'invalid_client', error_description: `AADSTS${code}: x`, error_codes: [code] })
    expect(aad(7000215)).toMatchObject({ code: 'AUTH_FAILED', fix: expect.stringContaining('secret value') })
    expect(aad(7000222)).toMatchObject({ code: 'AUTH_FAILED', fix: expect.stringContaining('expired') })
    expect(tokenError(400, { error: 'invalid_request', error_codes: [90002] })).toMatchObject({
      fix: expect.stringContaining('AZURE_TENANT_ID'),
    })
    expect(aad(700016)).toMatchObject({ fix: expect.stringContaining('AZURE_CLIENT_ID') })
  })

  it('maps a sign-in failure during a call', async () => {
    const fetch = (async () =>
      Response.json(
        { error: 'invalid_client', error_description: 'AADSTS7000222: expired', error_codes: [7000222] },
        { status: 401 },
      )) as typeof globalThis.fetch
    const p = createAzureProvider({
      subscriptionId: SUB,
      tenantId: 't',
      clientId: 'c',
      clientSecret: 's',
      fetch,
    })
    await expect(p.listDomains()).rejects.toMatchObject({ code: 'AUTH_FAILED' })
  })

  it('maps ARM errors', () => {
    const arm = (status: number, code: string) => azureError(status, { error: { code, message: 'm' } })
    expect(arm(403, 'AuthorizationFailed')).toMatchObject({
      code: 'AUTH_FAILED',
      fix: expect.stringContaining('DNS Zone Contributor'),
    })
    expect(arm(412, 'PreconditionFailed')).toMatchObject({ code: 'STALE_PLAN' })
    expect(arm(429, 'TooManyRequests')).toMatchObject({ code: 'RATE_LIMITED' })
    expect(arm(404, 'ResourceNotFound')).toMatchObject({ code: 'ZONE_NOT_FOUND' })
    expect(arm(404, 'SubscriptionNotFound')).toMatchObject({
      fix: expect.stringContaining('AZURE_SUBSCRIPTION_ID'),
    })
    expect(arm(401, 'ExpiredAuthenticationToken')).toMatchObject({ code: 'AUTH_FAILED' })
    expect(azureError(401, {}, true)).toMatchObject({
      fix: expect.stringContaining('az account get-access-token'),
    })
  })

  it('surfaces throttling after retries as RATE_LIMITED', async () => {
    const { p } = setup(() => [429, { error: { code: 'TooManyRequests', message: 'slow down' } }])
    await expect(p.listDomains()).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })

  it('refuses to start without credentials', () => {
    expect(() => azure.create({ subscriptionId: SUB })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
    expect(() => azure.create({ tenantId: 't', clientId: 'c', clientSecret: 's' })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
    expect(() => azure.create({ subscriptionId: SUB, accessToken: 'raw' })).not.toThrow()
  })

  it('reads TXT strings back as one value', () => {
    const [r] = fromAzure(
      set('TXT', 'x', { TXTRecords: [{ value: ['a'.repeat(255), 'b'] }] }),
      'rishipaul.com',
    )
    expect(r?.content).toBe(`${'a'.repeat(255)}b`)
  })
})

const LIVE = {
  tenantId: process.env.NAMEWIRE_LIVE_AZURE_TENANT_ID,
  clientId: process.env.NAMEWIRE_LIVE_AZURE_CLIENT_ID,
  clientSecret: process.env.NAMEWIRE_LIVE_AZURE_CLIENT_SECRET,
  subscriptionId: process.env.NAMEWIRE_LIVE_AZURE_SUBSCRIPTION_ID,
}
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_AZURE_ZONE

describe.skipIf(!process.env.NAMEWIRE_LIVE_AZURE_CLIENT_SECRET)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    await runProviderContract(azure.create(LIVE as Record<string, string>), LIVE_ZONE as string)
  }, 120_000)
})
