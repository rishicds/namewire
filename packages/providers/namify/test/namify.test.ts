import type { Change, NamewireError } from '@rishicds/namewire-core'
import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import {
  createNamifyProvider,
  fromNamify,
  namify,
  PRODUCTION_URL,
  SANDBOX_URL,
  toNamify,
} from '../src/index.ts'

type Call = {
  url: URL
  method: string
  body: Record<string, unknown> | undefined
  headers: Record<string, string>
}
type Route = (call: Call) => [number, unknown] | undefined

const ZONE = 'rishipaul.com'
const ORDER = {
  order_id: 124680932,
  domain_name: 'RishiPaul.com',
  status: 'Active',
  expiry_timestamp: 1835699117,
}

/** Answers the order lookup by default; `route` handles the rest. */
function setup(route: Route = () => undefined, apiKey = 'nk_test_abc') {
  const calls: Call[] = []
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const call = {
      url: new URL(input),
      method: init.method ?? 'GET',
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      headers: init.headers as Record<string, string>,
    }
    calls.push(call)
    const path = call.url.pathname
    const [status, json] =
      route(call) ??
      (path.endsWith('/domains/orders')
        ? [200, { total_orders: 1, orders_on_page: 1, orders: [ORDER] }]
        : [404, { message: 'No route' }])
    return new Response(JSON.stringify(json), { status })
  }) as typeof globalThis.fetch
  return { p: createNamifyProvider({ apiKey, customerId: '85384231', fetch, backoffMs: 0 }), calls }
}

const writes = (calls: Call[]) => calls.filter((c) => c.method !== 'GET')
const ok: [number, unknown] = [200, { status: 'SUCCESS', message: 'Record added successfully' }]

describe('record mapping', () => {
  it('reads hosts into FQDNs and gives each record a value-based id', () => {
    expect(fromNamify({ type: 'A', host: '@', value: '203.0.113.10', time_to_live: 3600 }, ZONE)).toEqual({
      id: `${ZONE}|A|203.0.113.10`,
      name: ZONE,
      type: 'A',
      content: '203.0.113.10',
      ttl: 3600,
    })
    expect(fromNamify({ type: 'CNAME', host: 'www', value: 'cname.vercel-dns.com.' }, ZONE)).toMatchObject({
      name: `www.${ZONE}`,
      content: 'cname.vercel-dns.com',
    })
    expect(
      fromNamify({ type: 'MX', host: '', value: 'aspmx.l.google.com', priority: 10 }, ZONE),
    ).toMatchObject({
      name: ZONE,
      priority: 10,
    })
    expect(
      fromNamify({ type: 'TXT', host: `_dmarc.${ZONE}`, value: '"v=DMARC1; p=none"' }, ZONE),
    ).toMatchObject({
      name: `_dmarc.${ZONE}`,
      content: 'v=DMARC1; p=none',
    })
  })

  it('writes the subdomain label, @ for the apex, priority only on MX', () => {
    expect(toNamify({ name: ZONE, type: 'A', content: '203.0.113.10', ttl: 300 }, ZONE, 7)).toEqual({
      order_id: 7,
      host: '@',
      value: '203.0.113.10',
      time_to_live: 300,
    })
    expect(toNamify({ name: `a.b.${ZONE}`, type: 'TXT', content: 'x' }, ZONE, 7)).toEqual({
      order_id: 7,
      host: 'a.b',
      value: 'x',
    })
    expect(toNamify({ name: ZONE, type: 'MX', content: 'mx.mail.com', priority: 20 }, ZONE, 7)).toMatchObject(
      {
        priority: 20,
      },
    )
  })
})

describe('environments', () => {
  it('picks the sandbox for nk_test_ keys and production otherwise', async () => {
    const test = setup()
    await test.p.listDomains()
    expect(test.calls[0]?.url.href.startsWith(`${SANDBOX_URL}/domains/orders`)).toBe(true)
    expect(test.calls[0]?.headers.authorization).toBe('Bearer nk_test_abc')

    const live = setup(undefined, 'nk_live_abc')
    await live.p.listDomains()
    expect(live.calls[0]?.url.href.startsWith(`${PRODUCTION_URL}/domains/orders`)).toBe(true)
  })
})

describe('domains and order IDs', () => {
  it('pages through the customer’s orders', async () => {
    const { p, calls } = setup((c) => {
      if (!c.url.pathname.endsWith('/domains/orders')) return undefined
      const page = Number(c.url.searchParams.get('page'))
      const orders = page === 1 ? [ORDER] : [{ order_id: 2, domain_name: 'second.dev' }]
      return [200, { total_orders: 2, orders_on_page: 1, orders }]
    })
    expect(await p.listDomains()).toEqual([
      { name: ZONE, expiresAt: new Date(1835699117 * 1000).toISOString() },
      { name: 'second.dev' },
    ])
    expect(calls.map((c) => c.url.searchParams.get('page'))).toEqual(['1', '2'])
    expect(calls.every((c) => c.url.searchParams.get('customer_id') === '85384231')).toBe(true)
  })

  it('finds the order ID by exact domain name and reuses it', async () => {
    const { p, calls } = setup((c) =>
      c.url.pathname.endsWith('/domains/orders')
        ? [200, { total_orders: 2, orders: [{ order_id: 1, domain_name: `old${ZONE}` }, ORDER] }]
        : c.url.pathname.endsWith('/dns/dns-records')
          ? [200, { dns_records: [] }]
          : undefined,
    )
    await p.listRecords(ZONE)
    await p.listRecords(ZONE)
    const lookups = calls.filter((c) => c.url.pathname.endsWith('/domains/orders'))
    expect(lookups).toHaveLength(1)
    expect(lookups[0]?.url.searchParams.get('search')).toBe(ZONE)
    const reads = calls.filter((c) => c.url.pathname.endsWith('/dns/dns-records'))
    expect(new Set(reads.map((c) => c.url.searchParams.get('order_id')))).toEqual(new Set(['124680932']))
  })

  it('fails with ZONE_NOT_FOUND when the customer has no such order', async () => {
    const { p } = setup((c) =>
      c.url.pathname.endsWith('/domains/orders') ? [200, { total_orders: 0, orders: [] }] : undefined,
    )
    await expect(p.listRecords(ZONE)).rejects.toMatchObject({ code: 'ZONE_NOT_FOUND' })
  })
})

describe('reading records', () => {
  it('asks for each type separately and keeps only that type', async () => {
    const byType: Record<string, unknown[]> = {
      A: [{ type: 'A', host: '@', value: '203.0.113.10', time_to_live: 3600, status: 'Active' }],
      CNAME: [{ type: 'CNAME', host: 'www', value: 'cname.vercel-dns.com' }],
      // A stray record of another type must not be listed twice.
      MX: [
        { type: 'MX', host: '@', value: 'aspmx.l.google.com', priority: 1 },
        { type: 'A', host: '@', value: '203.0.113.10' },
      ],
      NS: [
        { type: 'NS', host: '@', value: 'ns1.namify.host' },
        { type: 'NS', host: 'sub', value: 'ns.elsewhere.net' },
      ],
    }
    const { p, calls } = setup((c) =>
      c.url.pathname.endsWith('/dns/dns-records')
        ? [200, { dns_records: byType[c.url.searchParams.get('record_type') ?? ''] ?? [] }]
        : undefined,
    )
    const records = await p.listRecords(ZONE)
    expect(records.map((r) => `${r.type} ${r.name} ${r.content}`)).toEqual([
      `A ${ZONE} 203.0.113.10`,
      `CNAME www.${ZONE} cname.vercel-dns.com`,
      `MX ${ZONE} aspmx.l.google.com`,
      `NS ${ZONE} ns1.namify.host`,
      `NS sub.${ZONE} ns.elsewhere.net`,
    ])
    expect(
      calls
        .filter((c) => c.url.pathname.endsWith('/dns/dns-records'))
        .map((c) => c.url.searchParams.get('record_type')),
    ).toEqual(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV'])
    expect(await p.getNameservers(ZONE)).toEqual(['ns1.namify.host'])
  })
})

describe('writing records', () => {
  it('creates, modifies and deletes by host and value on the per-type endpoints', async () => {
    const { p, calls } = setup((c) => (c.method === 'GET' ? undefined : ok))
    await p.applyChanges(ZONE, [
      { action: 'delete', record: { name: `www.${ZONE}`, type: 'CNAME', content: 'old.netlify.app' } },
      {
        action: 'update',
        from: { name: ZONE, type: 'A', content: '203.0.113.10' },
        to: { name: ZONE, type: 'A', content: '76.76.21.21', ttl: 300 },
      },
      { action: 'create', record: { name: `www.${ZONE}`, type: 'CNAME', content: 'cname.vercel-dns.com' } },
      { action: 'create', record: { name: ZONE, type: 'MX', content: 'mx.mail.com', priority: 10 } },
    ])
    expect(writes(calls).map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      'DELETE /api/v1/dns/cname-record',
      'PUT /api/v1/dns/a-record',
      'POST /api/v1/dns/cname-record',
      'POST /api/v1/dns/mx-record',
    ])
    expect(writes(calls).map((c) => c.body)).toEqual([
      { order_id: 124680932, host: 'www', value: 'old.netlify.app' },
      {
        order_id: 124680932,
        host: '@',
        current_value: '203.0.113.10',
        new_value: '76.76.21.21',
        time_to_live: 300,
      },
      { order_id: 124680932, host: 'www', value: 'cname.vercel-dns.com' },
      { order_id: 124680932, host: '@', value: 'mx.mail.com', priority: 10 },
    ])
  })

  it('refuses unsupported changes up front, in validate and in apply, before any write', async () => {
    const changes: Change[] = [
      { action: 'create', record: { name: `www.${ZONE}`, type: 'CNAME', content: 'cname.vercel-dns.com' } },
      { action: 'create', record: { name: ZONE, type: 'CAA', content: '0 issue "letsencrypt.org"' } },
      { action: 'delete', record: { name: ZONE, type: 'ALIAS', content: 'x.netlify.app' } },
    ]
    const { p, calls } = setup((c) => (c.method === 'GET' ? undefined : ok))

    const err: NamewireError = await p.validateChanges?.(ZONE, changes).catch((e) => e)
    expect(err.code).toBe('VALIDATION')
    expect(err.message).toMatch(/CAA/)
    expect(err.message).toMatch(/ALIAS/)
    expect(err.fix).toMatch(/by hand/)
    expect(calls).toHaveLength(0)

    await expect(p.applyChanges(ZONE, changes)).rejects.toMatchObject({ code: 'VALIDATION' })
    expect(calls).toHaveLength(0)
  })

  it('refuses an update that would move a record to another name or type', async () => {
    const { p } = setup()
    await expect(
      p.validateChanges?.(ZONE, [
        {
          action: 'update',
          from: { name: ZONE, type: 'A', content: '203.0.113.10' },
          to: { name: `www.${ZONE}`, type: 'A', content: '203.0.113.10' },
        },
      ]),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
  })

  it('never retries a write', async () => {
    const { p, calls } = setup((c) => (c.method === 'GET' ? undefined : [502, { message: 'Upstream error' }]))
    await expect(
      p.applyChanges(ZONE, [{ action: 'create', record: { name: ZONE, type: 'TXT', content: 'x' } }]),
    ).rejects.toMatchObject({ code: 'PROVIDER_ERROR' })
    expect(writes(calls)).toHaveLength(1)
  })

  it('treats a 200 with status ERROR as a failure', async () => {
    const { p } = setup((c) =>
      c.method === 'GET' ? undefined : [200, { status: 'ERROR', message: 'Duplicate record found' }],
    )
    await expect(
      p.applyChanges(ZONE, [{ action: 'create', record: { name: ZONE, type: 'TXT', content: 'x' } }]),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})

describe('errors', () => {
  const fails = (status: number, body: unknown) =>
    setup((c) => (c.url.pathname.endsWith('/dns/dns-records') ? [status, body] : undefined)).p.listRecords(
      ZONE,
    )

  it('maps auth failures, including the wrong environment', async () => {
    await expect(fails(401, { message: 'Unauthorized' })).rejects.toMatchObject({ code: 'AUTH_FAILED' })
    const err: NamewireError = await fails(403, { message: 'environment_mismatch' }).catch((e) => e)
    expect(err.code).toBe('AUTH_FAILED')
    expect(err.fix).toMatch(/nk_test_/)
  })

  it('maps order, duplicate, activation and validation errors', async () => {
    await expect(fails(422, { status: 'ERROR', message: 'Invalid order ID' })).rejects.toMatchObject({
      code: 'ZONE_NOT_FOUND',
    })
    await expect(fails(422, { status: 'ERROR', message: 'Duplicate record found' })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
    await expect(
      fails(422, { status: 'ERROR', message: 'DNS service is not activated' }),
    ).rejects.toMatchObject({
      code: 'API_ACCESS_DISABLED',
    })
    await expect(fails(422, { message: 'The value field is required.' })).rejects.toMatchObject({
      code: 'VALIDATION',
    })
    await expect(fails(429, {})).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })

  it('maps an unknown customer to NOT_CONFIGURED', async () => {
    const { p } = setup(() => [422, { status: 'ERROR', message: 'Invalid customer ID' }])
    await expect(p.listDomains()).rejects.toMatchObject({ code: 'NOT_CONFIGURED' })
  })

  it('refuses to start without a key and a customer ID', () => {
    expect(() => namify.create({ apiKey: 'nk_test_x' })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
  })
})

const LIVE_KEY = process.env.NAMEWIRE_LIVE_NAMIFY_API_KEY
const LIVE_CUSTOMER = process.env.NAMEWIRE_LIVE_NAMIFY_CUSTOMER_ID
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_NAMIFY_ZONE

// Runs against the sandbox when given an nk_test_ key. The zone must be an order of the customer with DNS activated.
// The full contract (create, update, delete of a TXT record) fits what Namify's API supports, so nothing is skipped.
describe.skipIf(!LIVE_KEY)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    await runProviderContract(
      namify.create({ apiKey: LIVE_KEY as string, customerId: LIVE_CUSTOMER ?? '' }),
      LIVE_ZONE ?? '',
    )
  }, 60_000)
})
