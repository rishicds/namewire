import type { Change, NamewireError } from '@rishicds/namewire-core'
import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import {
  createGcpProvider,
  fromGcp,
  gcp,
  gcpError,
  type Rrset,
  toRrdata,
  toRrsetChange,
} from '../src/index.ts'

type Call = { method: string; path: string; query: URLSearchParams; body: unknown; auth?: string }
type Route = (call: Call) => [number, unknown] | undefined

const ZONE = {
  name: 'rishipaul-com',
  dnsName: 'rishipaul.com.',
  nameServers: ['ns-cloud-a1.googledomains.com.'],
  visibility: 'public',
}

function setup(route: Route, opts: { project?: string } = {}) {
  const calls: Call[] = []
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const url = new URL(input)
    const call: Call = {
      method: init.method ?? 'GET',
      path: url.pathname.replace('/dns/v1/projects/proj-1/', ''),
      query: url.searchParams,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
      auth: (init.headers as Record<string, string>).authorization,
    }
    calls.push(call)
    const [status, json] =
      route(call) ??
      (call.path === 'managedZones'
        ? [200, { managedZones: [ZONE] }]
        : [404, { error: { code: 404, message: 'No route' } }])
    return new Response(JSON.stringify(json), { status })
  }) as typeof globalThis.fetch
  const p = createGcpProvider({
    accessToken: 'ya29.test',
    project: opts.project ?? 'proj-1',
    fetch,
    backoffMs: 0,
    pollMs: 0,
  })
  return { p, calls }
}

const rrset = (name: string, type: string, rrdatas: string[], ttl = 300): Rrset => ({
  kind: 'dns#resourceRecordSet',
  name,
  type,
  ttl,
  rrdatas,
})

describe('record mapping', () => {
  it('reads each rrset value as one record, with FQDNs and priorities', () => {
    expect(
      fromGcp(rrset('Rishipaul.com.', 'MX', ['10 mx1.mail.com.', '20 mx2.mail.com.']), 'rishipaul.com'),
    ).toEqual([
      {
        id: 'rishipaul.com|MX|10 mx1.mail.com.',
        name: 'rishipaul.com',
        type: 'MX',
        content: 'mx1.mail.com',
        priority: 10,
        ttl: 300,
      },
      {
        id: 'rishipaul.com|MX|20 mx2.mail.com.',
        name: 'rishipaul.com',
        type: 'MX',
        content: 'mx2.mail.com',
        priority: 20,
        ttl: 300,
      },
    ])
    expect(
      fromGcp(rrset('rishipaul.com.', 'TXT', ['"v=spf1 include:_spf.google.com ~all"']), 'rishipaul.com')[0],
    ).toMatchObject({
      content: 'v=spf1 include:_spf.google.com ~all',
    })
    expect(
      fromGcp(rrset('_sip._tcp.rishipaul.com.', 'SRV', ['0 5 5060 sip.rishipaul.com.']), 'rishipaul.com')[0],
    ).toMatchObject({
      priority: 0,
      content: '5 5060 sip.rishipaul.com',
    })
    expect(fromGcp(rrset('rishipaul.com.', 'SOA', ['ns. hostmaster. 1 2 3 4 5']), 'rishipaul.com')).toEqual(
      [],
    )
  })

  it('lists routing-policy values so plans can see them', () => {
    const geo: Rrset = {
      name: 'www.rishipaul.com.',
      type: 'A',
      ttl: 60,
      routingPolicy: { geo: { items: [{ rrdatas: ['192.0.2.1'] }, { rrdatas: ['192.0.2.2'] }] } },
    }
    expect(fromGcp(geo, 'rishipaul.com').map((r) => r.content)).toEqual(['192.0.2.1', '192.0.2.2'])
  })

  it('writes fully qualified hostnames and quoted TXT', () => {
    expect(toRrdata({ name: 'www.rishipaul.com', type: 'CNAME', content: 'cname.vercel-dns.com' })).toBe(
      'cname.vercel-dns.com.',
    )
    expect(toRrdata({ name: 'rishipaul.com', type: 'MX', content: 'mx.mail.com', priority: 10 })).toBe(
      '10 mx.mail.com.',
    )
    expect(toRrdata({ name: 'rishipaul.com', type: 'TXT', content: 'say "hi"' })).toBe('"say \\"hi\\""')
    expect(toRrdata({ name: 'rishipaul.com', type: 'TXT', content: 'a'.repeat(300) })).toBe(
      `"${'a'.repeat(255)}" "${'a'.repeat(45)}"`,
    )
    expect(toRrdata({ name: 'rishipaul.com', type: 'A', content: '192.0.2.1' })).toBe('192.0.2.1')
  })
})

describe('toRrsetChange', () => {
  const zone = 'rishipaul.com'
  const txt = rrset('rishipaul.com.', 'TXT', ['"google-site-verification=abc"', '"v=spf1 -all"'], 3600)
  const live = new Map([['rishipaul.com|TXT', txt]])

  it('adds a value next to its siblings, keeping them byte-for-byte and keeping the rrset TTL', () => {
    const changes: Change[] = [
      { action: 'create', record: { name: zone, type: 'TXT', content: 'vercel=xyz', ttl: 60 } },
    ]
    const { additions, deletions } = toRrsetChange(zone, changes, live)
    expect(deletions).toEqual([txt])
    expect(additions).toEqual([
      { name: 'rishipaul.com.', type: 'TXT', ttl: 3600, rrdatas: [...(txt.rrdatas ?? []), '"vercel=xyz"'] },
    ])
  })

  it('deletes the exact live rrset, extra fields included, and only the named value', () => {
    const signed = { ...txt, signatureRrdatas: ['sig'] }
    const changes: Change[] = [
      { action: 'delete', record: { name: zone, type: 'TXT', content: 'v=spf1 -all' } },
    ]
    const { additions, deletions } = toRrsetChange(zone, changes, new Map([['rishipaul.com|TXT', signed]]))
    expect(deletions).toEqual([signed])
    expect(additions).toEqual([
      { name: 'rishipaul.com.', type: 'TXT', ttl: 3600, rrdatas: ['"google-site-verification=abc"'] },
    ])
  })

  it('replaces a single-value rrset with the plan TTL, and creates a new one from nothing', () => {
    const a = rrset('rishipaul.com.', 'A', ['192.0.2.1'], 3600)
    const changes: Change[] = [
      {
        action: 'update',
        from: { name: zone, type: 'A', content: '192.0.2.1' },
        to: { name: zone, type: 'A', content: '76.76.21.21', ttl: 60 },
      },
      {
        action: 'create',
        record: { name: 'www.rishipaul.com', type: 'CNAME', content: 'cname.vercel-dns.com' },
      },
    ]
    const { additions, deletions } = toRrsetChange(zone, changes, new Map([['rishipaul.com|A', a]]))
    expect(deletions).toEqual([a])
    expect(additions).toEqual([
      { name: 'rishipaul.com.', type: 'A', ttl: 60, rrdatas: ['76.76.21.21'] },
      { name: 'www.rishipaul.com.', type: 'CNAME', ttl: 300, rrdatas: ['cname.vercel-dns.com.'] },
    ])
  })

  it('deleting the last value removes the rrset without adding one', () => {
    const a = rrset('rishipaul.com.', 'A', ['192.0.2.1'])
    const { additions, deletions, expected } = toRrsetChange(
      zone,
      [{ action: 'delete', record: { name: zone, type: 'A', content: '192.0.2.1' } }],
      new Map([['rishipaul.com|A', a]]),
    )
    expect(deletions).toEqual([a])
    expect(additions).toEqual([])
    expect(expected.get('rishipaul.com|A')).toBeUndefined()
  })

  it('refuses a value that is gone and rrsets with a routing policy', () => {
    const gone: Change[] = [{ action: 'delete', record: { name: zone, type: 'TXT', content: 'not-there' } }]
    expect(() => toRrsetChange(zone, gone, live)).toThrow(expect.objectContaining({ code: 'STALE_PLAN' }))
    const policy = new Map([
      ['rishipaul.com|A', { name: 'rishipaul.com.', type: 'A', routingPolicy: { wrr: { items: [] } } }],
    ])
    const del: Change[] = [{ action: 'delete', record: { name: zone, type: 'A', content: '192.0.2.1' } }]
    expect(() => toRrsetChange(zone, del, policy)).toThrow(expect.objectContaining({ code: 'VALIDATION' }))
  })
})

describe('API calls', () => {
  it('finds the public zone by dnsName and pages through rrsets', async () => {
    const { p, calls } = setup((c) => {
      if (c.path === 'managedZones')
        return [200, { managedZones: [{ ...ZONE, name: 'internal', visibility: 'private' }, ZONE] }]
      if (c.path === 'managedZones/rishipaul-com/rrsets')
        return c.query.get('pageToken')
          ? [200, { rrsets: [rrset('www.rishipaul.com.', 'CNAME', ['cname.vercel-dns.com.'])] }]
          : [200, { rrsets: [rrset('rishipaul.com.', 'A', ['192.0.2.1'])], nextPageToken: 'p2' }]
    })
    const records = await p.listRecords('rishipaul.com')
    expect(records.map((r) => `${r.name} ${r.type} ${r.content}`)).toEqual([
      'rishipaul.com A 192.0.2.1',
      'www.rishipaul.com CNAME cname.vercel-dns.com',
    ])
    expect(calls[0]?.query.get('dnsName')).toBe('rishipaul.com.')
    expect(calls[0]?.auth).toBe('Bearer ya29.test')
    expect(await p.getNameservers('rishipaul.com')).toEqual(['ns-cloud-a1.googledomains.com'])
    expect(calls.filter((c) => c.path === 'managedZones')).toHaveLength(1) // zone cached
  })

  it('lists only public zones as domains', async () => {
    const { p } = setup((c) =>
      c.path === 'managedZones'
        ? [200, { managedZones: [ZONE, { name: 'corp', dnsName: 'corp.internal.', visibility: 'private' }] }]
        : undefined,
    )
    expect(await p.listDomains()).toEqual([{ name: 'rishipaul.com' }])
  })

  it('says clearly when two public zones match, or only a private one does', async () => {
    const two = setup((c) =>
      c.path === 'managedZones' ? [200, { managedZones: [ZONE, { ...ZONE, name: 'copy' }] }] : undefined,
    )
    await expect(two.p.listRecords('rishipaul.com')).rejects.toMatchObject({ code: 'CONFLICT' })
    const priv = setup((c) =>
      c.path === 'managedZones' ? [200, { managedZones: [{ ...ZONE, visibility: 'private' }] }] : undefined,
    )
    const err = (await priv.p.listRecords('rishipaul.com').catch((e) => e)) as NamewireError
    expect(err.code).toBe('ZONE_NOT_FOUND')
    expect(err.fix).toContain('private')
  })

  it('sends one change, waits for done, then reads the rrset back', async () => {
    const before = rrset('rishipaul.com.', 'TXT', ['"v=spf1 -all"'])
    let stored = before
    let polls = 0
    const { p, calls } = setup((c) => {
      if (c.path === 'managedZones/rishipaul-com/rrsets') {
        expect(c.query.get('name')).toBe('rishipaul.com.')
        expect(c.query.get('type')).toBe('TXT')
        return [200, { rrsets: [stored] }]
      }
      if (c.method === 'POST' && c.path === 'managedZones/rishipaul-com/changes') {
        stored = (c.body as { additions: Rrset[] }).additions[0] as Rrset
        return [200, { id: '7', status: 'pending' }]
      }
      if (c.path === 'managedZones/rishipaul-com/changes/7')
        return [200, { id: '7', status: ++polls < 2 ? 'pending' : 'done' }]
    })
    await p.applyChanges('rishipaul.com', [
      { action: 'create', record: { name: 'rishipaul.com', type: 'TXT', content: 'vercel=xyz' } },
    ])
    const post = calls.find((c) => c.method === 'POST')
    expect(post?.body).toEqual({
      deletions: [before],
      additions: [
        { name: 'rishipaul.com.', type: 'TXT', ttl: 300, rrdatas: ['"v=spf1 -all"', '"vercel=xyz"'] },
      ],
    })
    expect(polls).toBe(2)
    expect(calls.at(-1)?.path).toBe('managedZones/rishipaul-com/rrsets')
  })

  it('fails loudly when the rrset reads back differently', async () => {
    const { p } = setup((c) => {
      if (c.path === 'managedZones/rishipaul-com/rrsets') return [200, { rrsets: [] }]
      if (c.method === 'POST') return [200, { id: '8', status: 'done' }]
    })
    await expect(
      p.applyChanges('rishipaul.com', [
        { action: 'create', record: { name: 'rishipaul.com', type: 'A', content: '192.0.2.1' } },
      ]),
    ).rejects.toMatchObject({ code: 'PROVIDER_ERROR' })
  })

  it('does not retry a change that failed on the server', async () => {
    const { p, calls } = setup((c) => {
      if (c.path === 'managedZones/rishipaul-com/rrsets') return [200, { rrsets: [] }]
      if (c.method === 'POST') return [503, { error: { code: 503, message: 'Backend Error' } }]
    })
    await expect(
      p.applyChanges('rishipaul.com', [
        { action: 'create', record: { name: 'rishipaul.com', type: 'A', content: '192.0.2.1' } },
      ]),
    ).rejects.toMatchObject({ code: 'PROVIDER_ERROR' })
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1)
  })

  it('maps an API that is turned off to API_ACCESS_DISABLED with the enable link', async () => {
    const { p } = setup(() => [
      403,
      {
        error: {
          code: 403,
          message:
            'Cloud DNS API has not been used in project 123 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/dns.googleapis.com/overview?project=123 then retry.',
          errors: [{ reason: 'accessNotConfigured' }],
          status: 'PERMISSION_DENIED',
        },
      },
    ])
    const err = (await p.listDomains().catch((e) => e)) as NamewireError
    expect(err.code).toBe('API_ACCESS_DISABLED')
    expect(err.fix).toContain(
      'https://console.cloud.google.com/apis/library/dns.googleapis.com?project=proj-1',
    )
    expect(err.fix).toContain('gcloud services enable dns.googleapis.com')
  })
})

describe('gcpError', () => {
  const body = (code: number, reason: string, status?: string) => ({
    error: { code, message: reason, errors: [{ reason }], status },
  })
  it.each([
    [401, body(401, 'authError'), 'AUTH_FAILED'],
    [403, body(403, 'forbidden'), 'AUTH_FAILED'],
    [403, body(403, 'rateLimitExceeded'), 'RATE_LIMITED'],
    [403, body(403, 'userRateLimitExceeded'), 'RATE_LIMITED'],
    [429, body(429, 'x', 'RESOURCE_EXHAUSTED'), 'RATE_LIMITED'],
    [403, body(403, 'inactiveBillingState'), 'API_ACCESS_DISABLED'],
    [404, body(404, 'notFound'), 'ZONE_NOT_FOUND'],
    [412, body(412, 'preconditionFailed'), 'STALE_PLAN'],
    [409, body(409, 'alreadyExists'), 'CONFLICT'],
    [400, body(400, 'invalidValue'), 'VALIDATION'],
  ])('HTTP %i %j → %s', (status, b, code) => {
    const err = gcpError(status, b, 'proj-1')
    expect(err?.code).toBe(code)
    expect(err?.fix).toBeTruthy()
  })

  it('tells a 403 apart: missing role names the role', () => {
    expect(gcpError(403, body(403, 'forbidden'), 'proj-1')?.fix).toContain('roles/dns.editor')
  })
})

describe('plugin', () => {
  it('needs a key or a token', () => {
    expect(() => gcp.create({})).toThrow(expect.objectContaining({ code: 'NOT_CONFIGURED' }))
    expect(gcp.create({ accessToken: 't', project: 'p' }).id).toBe('gcp')
  })

  it('defers reading the key, then asks for a project when none is known', async () => {
    const p = gcp.create({ key: JSON.stringify({ client_email: 'a@b', private_key: 'x' }) })
    await expect(p.listDomains()).rejects.toMatchObject({ code: 'NOT_CONFIGURED' })
  })
})

// NAMEWIRE_LIVE_GCP_CREDENTIALS: a service-account key (JSON or path) for a project with a throwaway zone.
const LIVE_KEY = process.env.NAMEWIRE_LIVE_GCP_CREDENTIALS
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_GCP_ZONE

describe.skipIf(!LIVE_KEY)('live contract', () => {
  it('round-trips records', async () => {
    if (!LIVE_ZONE)
      throw new Error('Set NAMEWIRE_LIVE_GCP_ZONE to the throwaway zone, e.g. namewire-test.com')
    const creds: Record<string, string> = { key: LIVE_KEY as string }
    if (process.env.NAMEWIRE_LIVE_GCP_PROJECT) creds.project = process.env.NAMEWIRE_LIVE_GCP_PROJECT
    await runProviderContract(gcp.create(creds), LIVE_ZONE)
  }, 120_000)
})
