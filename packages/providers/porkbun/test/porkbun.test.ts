import type { NamewireError } from '@rishicds/namewire-core'
import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import { createPorkbunProvider, fromPorkbun, porkbun, toPorkbun } from '../src/index.ts'

type Call = { path: string; body: Record<string, unknown>; headers: Record<string, string> }
type Route = (call: Call) => [number, unknown] | undefined

function setup(route: Route) {
  const calls: Call[] = []
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const call = {
      path: new URL(input).pathname.replace('/api/json/v3/', ''),
      body: JSON.parse(String(init.body)),
      headers: init.headers as Record<string, string>,
    }
    calls.push(call)
    const [status, json] = route(call) ?? [
      400,
      { status: 'ERROR', code: 'INVALID_PATH', message: 'No route' },
    ]
    return new Response(JSON.stringify(json), { status })
  }) as typeof globalThis.fetch
  return { p: createPorkbunProvider({ apiKey: 'pk1', secretKey: 'sk1', fetch, backoffMs: 0 }), calls }
}

const ok = (rest: object = {}): [number, unknown] => [200, { status: 'SUCCESS', ...rest }]
const pb = (r: { name: string; type: string; content: string; prio?: number }) => ({
  id: '1',
  ttl: 600,
  prio: null,
  ...r,
})

describe('record mapping', () => {
  it('reads full names into the core model', () => {
    expect(fromPorkbun(pb({ name: 'shop.com', type: 'A', content: '192.0.2.1' }), 'shop.com')).toEqual({
      id: '1',
      name: 'shop.com',
      type: 'A',
      content: '192.0.2.1',
      ttl: 600,
    })
    expect(
      fromPorkbun(pb({ name: 'shop.com', type: 'MX', content: 'mx.mail.com', prio: 10 }), 'shop.com'),
    ).toMatchObject({
      priority: 10,
    })
    expect(
      fromPorkbun(pb({ name: 'shop.com', type: 'TXT', content: '"v=spf1 -all"' }), 'shop.com'),
    ).toMatchObject({
      content: 'v=spf1 -all',
    })
    expect(
      fromPorkbun(pb({ name: 'shop.com', type: 'SSHFP', content: '1 1 abc' }), 'shop.com'),
    ).toBeUndefined()
  })

  it('writes the subdomain part only, blank for the apex', () => {
    expect(toPorkbun({ name: 'shop.com', type: 'A', content: '192.0.2.1', ttl: 600 }, 'shop.com')).toEqual({
      name: '',
      type: 'A',
      content: '192.0.2.1',
      ttl: 600,
    })
    expect(
      toPorkbun({ name: 'a.b.shop.com', type: 'CNAME', content: 'x.vercel.app' }, 'shop.com'),
    ).toMatchObject({ name: 'a.b' })
    expect(
      toPorkbun({ name: 'shop.com', type: 'MX', content: 'mx.mail.com', priority: 10 }, 'shop.com'),
    ).toMatchObject({ prio: 10 })
    expect(toPorkbun({ name: 'shop.com', type: 'TXT', content: 'v=spf1 -all' }, 'shop.com')).toMatchObject({
      content: 'v=spf1 -all',
    })
  })
})

describe('API calls', () => {
  it('sends keys in the body and pages domains 1000 at a time', async () => {
    const { p, calls } = setup((c) => {
      if (c.path !== 'domain/listAll') return undefined
      const start = Number(c.body.start)
      const n = start === 0 ? 1000 : 2
      return ok({
        domains: Array.from({ length: n }, (_, i) => ({
          domain: `d${start + i}.com`,
          expireDate: '2027-01-01 00:00:00',
        })),
      })
    })
    const domains = await p.listDomains()
    expect(domains).toHaveLength(1002)
    expect(domains[0]).toEqual({ name: 'd0.com', expiresAt: '2027-01-01 00:00:00' })
    expect(calls.map((c) => c.body.start)).toEqual([0, 1000])
    expect(calls[0]?.body).toMatchObject({ apikey: 'pk1', secretapikey: 'sk1' })
  })

  it('creates, edits and deletes per record, with an idempotency key on each write', async () => {
    const { p, calls } = setup(() => ok({ id: 99 }))
    await p.applyChanges('shop.com', [
      { action: 'delete', record: { id: '11', name: 'shop.com', type: 'A', content: '192.0.2.1' } },
      {
        action: 'update',
        from: { id: '12', name: 'www.shop.com', type: 'CNAME', content: 'old' },
        to: { name: 'www.shop.com', type: 'CNAME', content: 'new' },
      },
      { action: 'create', record: { name: 'shop.com', type: 'ALIAS', content: 'x.vercel.app', ttl: 600 } },
    ])
    expect(calls.map((c) => c.path)).toEqual([
      'dns/delete/shop.com/11',
      'dns/edit/shop.com/12',
      'dns/create/shop.com',
    ])
    expect(calls[1]?.body).toMatchObject({ name: 'www', type: 'CNAME', content: 'new' })
    expect(calls[2]?.body).toMatchObject({ name: '', type: 'ALIAS', content: 'x.vercel.app', ttl: 600 })
    expect(calls.every((c) => c.headers['idempotency-key'])).toBe(true)
    expect(calls.some((c) => 'dryRun' in c.body)).toBe(false)
  })

  it('validates with dryRun and fails the plan when Porkbun says it would not succeed', async () => {
    const { p, calls } = setup(() =>
      ok({ dryRun: true, wouldSucceed: false, message: 'Name already has a CNAME.' }),
    )
    const change = {
      action: 'create',
      record: { name: 'app.shop.com', type: 'A', content: '192.0.2.1' },
    } as const
    await expect(p.validateChanges?.('shop.com', [change])).rejects.toMatchObject({ code: 'VALIDATION' })
    expect(calls[0]?.body).toMatchObject({ dryRun: true, name: 'app' })
  })

  it('reads records and nameservers', async () => {
    const { p } = setup((c) =>
      c.path === 'dns/retrieve/shop.com'
        ? ok({
            records: [
              {
                id: '5',
                name: 'www.shop.com',
                type: 'CNAME',
                content: 'x.vercel.app',
                ttl: '600',
                prio: null,
              },
            ],
          })
        : c.path === 'domain/getNs/shop.com'
          ? ok({ ns: ['curitiba.ns.porkbun.com'] })
          : undefined,
    )
    expect(await p.listRecords('shop.com')).toEqual([
      { id: '5', name: 'www.shop.com', type: 'CNAME', content: 'x.vercel.app', ttl: 600 },
    ])
    expect(await p.getNameservers('shop.com')).toEqual(['curitiba.ns.porkbun.com'])
  })
})

describe('errors', () => {
  const fails = (status: number, body: object) =>
    setup(() => [status, { status: 'ERROR', ...body }]).p.listRecords('shop.com')

  it('maps a domain that is not opted in to API_ACCESS_DISABLED with the toggle in the fix', async () => {
    const err: NamewireError = await fails(400, {
      code: 'API_ACCESS_DISABLED',
      message: 'API access is not enabled for this domain.',
    }).catch((e) => e)
    expect(err.code).toBe('API_ACCESS_DISABLED')
    expect(err.fix).toMatch(/Opt In All Domains/)
    // Older API versions answered 200 with only a message.
    await expect(fails(200, { message: 'Domain is not opted in to API access.' })).rejects.toMatchObject({
      code: 'API_ACCESS_DISABLED',
    })
  })

  it('maps bad keys and 401 to AUTH_FAILED', async () => {
    await expect(
      fails(400, { code: 'INVALID_API_KEYS_002', message: 'Invalid API key.' }),
    ).rejects.toMatchObject({ code: 'AUTH_FAILED' })
    await expect(fails(401, {})).rejects.toMatchObject({ code: 'AUTH_FAILED' })
  })

  it('maps allowlists, missing domains and duplicates', async () => {
    await expect(fails(403, { code: 'IP_NOT_ALLOWED' })).rejects.toMatchObject({ code: 'IP_NOT_WHITELISTED' })
    await expect(fails(400, { code: 'DOMAIN_NOT_FOUND' })).rejects.toMatchObject({ code: 'ZONE_NOT_FOUND' })
    await expect(fails(400, { code: 'DUPLICATE_RECORD', existingId: '7' })).rejects.toMatchObject({
      code: 'CONFLICT',
    })
  })

  it('refuses to start without both keys', () => {
    expect(() => porkbun.create({ apiKey: 'pk' })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
  })
})

const LIVE_KEY = process.env.NAMEWIRE_LIVE_PORKBUN_API_KEY
const LIVE_SECRET = process.env.NAMEWIRE_LIVE_PORKBUN_SECRET_API_KEY
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_PORKBUN_ZONE

describe.skipIf(!LIVE_KEY || !LIVE_SECRET || !LIVE_ZONE)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    await runProviderContract(
      porkbun.create({ apiKey: LIVE_KEY as string, secretKey: LIVE_SECRET as string }),
      LIVE_ZONE as string,
    )
  }, 60_000)
})
