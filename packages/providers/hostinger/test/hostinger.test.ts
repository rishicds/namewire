import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import { createHostingerProvider, fromHostinger, hostinger, toContent } from '../src/index.ts'

/** The fields the fake reads from Hostinger write bodies. */
type Body = {
  name: string
  type: string
  content: string
  new_content: string
  ttl?: number
  filters: { name: string; type: string; content: string }[]
}
type Call = { method: string; url: URL; body: Body; headers: Record<string, string> }
type Set = { name: string; type: string; ttl: number; records: { content: string; is_disabled?: boolean }[] }

/**
 * A fake Hostinger zone that follows the documented semantics of the per-value endpoints,
 * so the verify-after-write re-read sees what a real write would leave behind.
 */
function fakeHostinger(initial: Set[], opts: { ignoreWrites?: boolean; fail?: [number, unknown] } = {}) {
  let zone: Set[] = structuredClone(initial)
  const calls: Call[] = []
  const setOf = (name: string, type: string) => zone.find((s) => s.name === name && s.type === type)
  // Documented: trailing dots on targets and quotes around TXT values are optional when matching.
  const same = (a: string, b: string) => {
    const n = (s: string) =>
      s
        .replace(/^"(.*)"$/, '$1')
        .replace(/\.$/, '')
        .toLowerCase()
    return n(a) === n(b)
  }
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const call: Call = {
      method: init.method ?? 'GET',
      url: new URL(input),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      headers: init.headers as Record<string, string>,
    }
    calls.push(call)
    const reply = (status: number, json: unknown) => new Response(JSON.stringify(json), { status })
    if (opts.fail) return reply(...opts.fail)
    const path = call.url.pathname
    const b = call.body
    if (call.method === 'GET' && path === '/api/dns/v1/zones/shop.com') return reply(200, zone)
    if (call.method === 'GET' && path === '/api/domains/v1/portfolio')
      return reply(200, [
        { id: 1, domain: 'shop.com', type: 'domain', status: 'active', expires_at: '2027-01-01T00:00:00Z' },
        { id: 2, domain: null, type: 'free_domain', status: 'pending_setup' },
      ])
    if (opts.ignoreWrites && call.method !== 'GET') return reply(200, { message: 'Request accepted' })
    if (call.method === 'POST' && path.endsWith('/records')) {
      const s = setOf(b.name, b.type)
      if (s) {
        s.records.push({ content: b.content })
        if (b.ttl) s.ttl = b.ttl
      } else zone.push({ name: b.name, type: b.type, ttl: b.ttl ?? 14400, records: [{ content: b.content }] })
      return reply(200, { message: 'Request accepted' })
    }
    if (call.method === 'PATCH' && path.endsWith('/records')) {
      const v = setOf(b.name, b.type)?.records.find((r) => same(r.content, b.content))
      if (!v) return reply(404, { message: 'Record not found', correlation_id: 'c1' })
      v.content = b.new_content
      if (b.ttl) (setOf(b.name, b.type) as Set).ttl = b.ttl
      return reply(200, { message: 'Request accepted' })
    }
    if (call.method === 'DELETE' && path === '/api/dns/v1/zones/shop.com') {
      for (const f of b.filters) {
        const s = setOf(f.name, f.type)
        if (!s?.records.some((r) => same(r.content, f.content)))
          return reply(404, { message: 'Record not found' })
        s.records = s.records.filter((r) => !same(r.content, f.content))
      }
      zone = zone.filter((s) => s.records.length)
      return reply(200, { message: 'Request accepted' })
    }
    return reply(404, { message: 'Not found' })
  }) as typeof globalThis.fetch
  return {
    p: createHostingerProvider({ token: 't1', fetch, backoffMs: 0 }),
    calls,
    writes: () => calls.filter((c) => c.method !== 'GET'),
    zone: () => zone,
  }
}

const set = (name: string, type: string, ...contents: string[]): Set => ({
  name,
  type,
  ttl: 14400,
  records: contents.map((content) => ({ content, is_disabled: false })),
})

describe('record mapping', () => {
  it('reads Hostinger name+type sets into one core record per value', () => {
    const z = 'shop.com'
    expect(fromHostinger(set('@', 'A', '192.0.2.1', '192.0.2.2'), z)).toEqual([
      { id: 'shop.com|A|192.0.2.1', name: 'shop.com', type: 'A', content: '192.0.2.1', ttl: 14400 },
      { id: 'shop.com|A|192.0.2.2', name: 'shop.com', type: 'A', content: '192.0.2.2', ttl: 14400 },
    ])
    expect(fromHostinger(set('www', 'CNAME', 'X.vercel.app.'), z)[0]).toMatchObject({
      name: 'www.shop.com',
      content: 'x.vercel.app',
    })
    expect(fromHostinger(set('@', 'TXT', '"v=spf1 -all"'), z)[0]).toMatchObject({ content: 'v=spf1 -all' })
    expect(fromHostinger(set('@', 'MX', '10 mx1.mail.com.'), z)[0]).toMatchObject({
      content: 'mx1.mail.com',
      priority: 10,
    })
    expect(fromHostinger(set('_sip._tcp', 'SRV', '5 10 5060 sip.shop.com.'), z)[0]).toMatchObject({
      name: '_sip._tcp.shop.com',
      content: '10 5060 sip.shop.com',
      priority: 5,
    })
    expect(fromHostinger(set('@', 'CAA', '0 issue "letsencrypt.org"'), z)[0]).toMatchObject({
      content: '0 issue "letsencrypt.org"',
    })
    expect(fromHostinger(set('@', 'SOA', 'ns1.dns-parking.com. ...'), z)).toEqual([])
    expect(
      fromHostinger({ ...set('@', 'A'), records: [{ content: '192.0.2.9', is_disabled: true }] }, z),
    ).toEqual([])
  })

  it('writes priority back into MX and SRV content', () => {
    expect(toContent({ name: 'shop.com', type: 'MX', content: 'mx.mail.com', priority: 10 })).toBe(
      '10 mx.mail.com',
    )
    expect(toContent({ name: '_sip._tcp.shop.com', type: 'SRV', content: '10 5060 sip', priority: 5 })).toBe(
      '5 10 5060 sip',
    )
    expect(toContent({ name: 'shop.com', type: 'A', content: '192.0.2.1' })).toBe('192.0.2.1')
  })
})

describe('reads', () => {
  it('sends the bearer token and lists domains, skipping unclaimed free domains', async () => {
    const { p, calls } = fakeHostinger([])
    expect(await p.listDomains()).toEqual([{ name: 'shop.com', expiresAt: '2027-01-01T00:00:00Z' }])
    expect(calls[0]?.url.href).toBe('https://developers.hostinger.com/api/domains/v1/portfolio')
    expect(calls[0]?.headers).toMatchObject({ authorization: 'Bearer t1' })
  })
})

describe('writes', () => {
  it('creates through the add-only endpoint and never sends overwrite', async () => {
    const f = fakeHostinger([set('@', 'TXT', '"v=spf1 include:mail.com ~all"')])
    await f.p.applyChanges('shop.com', [
      { action: 'create', record: { name: 'shop.com', type: 'TXT', content: 'verify=abc', ttl: 300 } },
      {
        action: 'create',
        record: { name: 'app.shop.com', type: 'CNAME', content: 'x.vercel.app', ttl: 300 },
      },
    ])
    expect(f.writes().map((c) => [c.method, c.url.pathname, c.body])).toEqual([
      // The apex TXT set already holds SPF, so its TTL is left alone.
      ['POST', '/api/dns/v1/zones/shop.com/records', { name: '@', type: 'TXT', content: 'verify=abc' }],
      [
        'POST',
        '/api/dns/v1/zones/shop.com/records',
        { name: 'app', type: 'CNAME', content: 'x.vercel.app', ttl: 300 },
      ],
    ])
    expect(JSON.stringify(f.calls.map((c) => c.body))).not.toContain('overwrite')
    expect(f.calls.some((c) => c.method === 'PUT')).toBe(false)
    expect(
      f
        .zone()
        .find((s) => s.type === 'TXT')
        ?.records.map((r) => r.content),
    ).toEqual(['"v=spf1 include:mail.com ~all"', 'verify=abc'])
  })

  it('updates one value in place and leaves the rest of the set and zone alone', async () => {
    const f = fakeHostinger([
      set('@', 'A', '192.0.2.1', '192.0.2.2'),
      set('@', 'MX', '10 mx.mail.com.'),
      set('www', 'CNAME', 'old.host.'),
    ])
    const live = await f.p.listRecords('shop.com')
    const from = live.find((r) => r.name === 'www.shop.com')
    if (!from) throw new Error('fixture')
    await f.p.applyChanges('shop.com', [
      { action: 'update', from, to: { name: 'www.shop.com', type: 'CNAME', content: 'new.host', ttl: 300 } },
    ])
    expect(f.writes()).toHaveLength(1)
    expect(f.writes()[0]).toMatchObject({
      method: 'PATCH',
      body: { name: 'www', type: 'CNAME', content: 'old.host', new_content: 'new.host', ttl: 300 },
    })
    expect(f.zone()).toEqual([
      set('@', 'A', '192.0.2.1', '192.0.2.2'),
      set('@', 'MX', '10 mx.mail.com.'),
      { ...set('www', 'CNAME', 'new.host'), ttl: 300 },
    ])
  })

  it('deletes exactly one value of a multi-value set, always with content', async () => {
    const f = fakeHostinger([set('@', 'A', '192.0.2.1', '192.0.2.2')])
    const [first] = await f.p.listRecords('shop.com')
    await f.p.applyChanges('shop.com', [{ action: 'delete', record: first as never }])
    expect(f.writes()).toEqual([
      expect.objectContaining({
        method: 'DELETE',
        body: { filters: [{ name: '@', type: 'A', content: '192.0.2.1' }] },
      }),
    ])
    expect(f.zone()).toEqual([set('@', 'A', '192.0.2.2')])
  })

  it('fails when the re-read does not show the changes', async () => {
    const f = fakeHostinger([set('@', 'A', '192.0.2.1')], { ignoreWrites: true })
    await expect(
      f.p.applyChanges('shop.com', [
        { action: 'create', record: { name: 'app.shop.com', type: 'A', content: '192.0.2.7' } },
      ]),
    ).rejects.toMatchObject({
      code: 'PROVIDER_ERROR',
      message: expect.stringContaining('missing app.shop.com|A|192.0.2.7'),
    })
  })

  it('turns a 404 on a value that vanished into STALE_PLAN', async () => {
    const f = fakeHostinger([set('@', 'A', '192.0.2.1')])
    await expect(
      f.p.applyChanges('shop.com', [
        { action: 'delete', record: { name: 'shop.com', type: 'A', content: '192.0.2.99' } },
      ]),
    ).rejects.toMatchObject({ code: 'STALE_PLAN' })
  })
})

describe('validateChanges', () => {
  function validating(nameservers: Record<string, string> | 404) {
    const calls: Call[] = []
    const fetch = (async (input: URL, init: RequestInit = {}) => {
      const url = new URL(input)
      calls.push({
        method: init.method ?? 'GET',
        url,
        body: init.body && JSON.parse(String(init.body)),
        headers: {},
      })
      if (url.pathname.startsWith('/api/domains/v1/portfolio/'))
        return nameservers === 404
          ? new Response(JSON.stringify({ message: 'Domain is not registered at Hostinger' }), {
              status: 404,
            })
          : new Response(JSON.stringify({ domain: 'shop.com', name_servers: nameservers }), { status: 200 })
      return new Response(JSON.stringify({ message: 'Request accepted' }), { status: 200 })
    }) as typeof globalThis.fetch
    return { p: createHostingerProvider({ token: 't', fetch, backoffMs: 0 }), calls }
  }

  it('validates creates with overwrite:false, skipping names the plan also deletes at', async () => {
    const { p, calls } = validating({ ns1: 'ns1.dns-parking.com', ns2: 'ns2.dns-parking.com' })
    await p.validateChanges?.('shop.com', [
      { action: 'delete', record: { name: 'www.shop.com', type: 'A', content: '192.0.2.1' } },
      { action: 'create', record: { name: 'www.shop.com', type: 'CNAME', content: 'x.vercel.app' } },
      { action: 'create', record: { name: 'shop.com', type: 'TXT', content: 'verify=abc', ttl: 300 } },
    ])
    const v = calls.find((c) => c.url.pathname.endsWith('/validate'))
    expect(v?.body).toEqual({
      overwrite: false,
      zone: [{ name: '@', type: 'TXT', ttl: 300, records: [{ content: 'verify=abc' }] }],
    })
  })

  it("refuses when the domain doesn't use Hostinger's nameservers", async () => {
    const { p } = validating({ ns1: 'ada.ns.cloudflare.com', ns2: 'bob.ns.cloudflare.com' })
    await expect(
      p.validateChanges?.('shop.com', [
        { action: 'create', record: { name: 'shop.com', type: 'A', content: '192.0.2.1' } },
      ]),
    ).rejects.toMatchObject({ code: 'VALIDATION', fix: expect.stringContaining('nameservers') })
  })

  it('skips the nameserver check for domains registered elsewhere', async () => {
    const { p } = validating(404)
    await expect(
      p.validateChanges?.('shop.com', [
        { action: 'create', record: { name: 'shop.com', type: 'A', content: '192.0.2.1' } },
      ]),
    ).resolves.toBeUndefined()
  })
})

describe('errors', () => {
  const fails = (status: number, body: object) =>
    fakeHostinger([], { fail: [status, body] }).p.listRecords('shop.com')

  it('maps auth, not found, validation and rate limit', async () => {
    await expect(fails(401, { message: 'Unauthenticated', correlation_id: 'c' })).rejects.toMatchObject({
      code: 'AUTH_FAILED',
      fix: expect.stringContaining('hpanel.hostinger.com/profile/api'),
    })
    await expect(fails(404, { message: 'Not found' })).rejects.toMatchObject({
      code: 'ZONE_NOT_FOUND',
      fix: expect.stringContaining('hosted somewhere else'),
    })
    await expect(
      fails(422, { message: 'Invalid', errors: { 'zone.0.ttl': ['The ttl must be at least 60.'] } }),
    ).rejects.toMatchObject({
      code: 'VALIDATION',
      message: expect.stringContaining('zone.0.ttl: The ttl must be at least 60.'),
    })
    await expect(fails(429, { message: 'Too Many Attempts.' })).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    })
    await expect(fails(409, { message: 'Disabled record' })).rejects.toMatchObject({
      code: 'CONFLICT',
      fix: expect.stringContaining('disabled'),
    })
  })

  it('refuses to start without a token', () => {
    expect(() => hostinger.create({})).toThrow(expect.objectContaining({ code: 'NOT_CONFIGURED' }))
  })
})

const LIVE_TOKEN = process.env.NAMEWIRE_LIVE_HOSTINGER_API_TOKEN
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_HOSTINGER_ZONE

describe.skipIf(!LIVE_TOKEN)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    if (!LIVE_ZONE) throw new Error('Set NAMEWIRE_LIVE_HOSTINGER_ZONE to a throwaway zone.')
    await runProviderContract(hostinger.create({ token: LIVE_TOKEN as string }), LIVE_ZONE)
  }, 120_000)
})
