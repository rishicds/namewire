import type { Change, NamewireError } from '@rishicds/namewire-core'
import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import {
  aws,
  changeBatchXml,
  createRoute53Provider,
  decodeTxt,
  encodeTxt,
  parseRecordSet,
  parseXml,
  type RecordSet,
  route53Error,
  toRecordSetChanges,
} from '../src/index.ts'

const NS = 'xmlns="https://route53.amazonaws.com/doc/2013-04-01/"'
const ZONE = 'rishipaul.com'

type Call = { method: string; url: URL; body?: string; headers: Record<string, string> }
type Reply = [number, string]
type Route = (call: Call, calls: Call[]) => Reply | undefined

function fakeFetch(route: Route) {
  const calls: Call[] = []
  const fetch = (async (input: URL, init: RequestInit = {}) => {
    const call = {
      method: init.method ?? 'GET',
      url: new URL(input),
      ...(init.body !== undefined && { body: String(init.body) }),
      headers: init.headers as Record<string, string>,
    }
    calls.push(call)
    const [status, xml] = route(call, calls) ?? [404, errorXml('NoSuchRoute', `No route for ${call.url}`)]
    return new Response(xml, { status })
  }) as typeof globalThis.fetch
  return { fetch, calls }
}

// ── XML fixtures, shaped like the API reference's examples ────────────────────

const errorXml = (code: string, message: string) =>
  `<?xml version="1.0"?>\n<ErrorResponse ${NS}><Error><Type>Sender</Type><Code>${code}</Code><Message>${message}</Message></Error><RequestId>r1</RequestId></ErrorResponse>`
const batchErrorXml = (...messages: string[]) =>
  `<?xml version="1.0"?>\n<InvalidChangeBatch ${NS}><Messages>${messages.map((m) => `<Message>${m}</Message>`).join('')}</Messages><RequestId>r1</RequestId></InvalidChangeBatch>`

const hz = (id: string, name: string, priv = false) =>
  `<HostedZone><Id>/hostedzone/${id}</Id><Name>${name}.</Name><CallerReference>c</CallerReference><Config><PrivateZone>${priv}</PrivateZone></Config>` +
  `<Features><ChangeGuardrails><ChangeGuardrail><Name>decoy</Name><Status>ok</Status></ChangeGuardrail></ChangeGuardrails></Features><ResourceRecordSetCount>3</ResourceRecordSetCount></HostedZone>`
const byName = (zones: string[], next?: [string, string]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<ListHostedZonesByNameResponse ${NS}><HostedZones>${zones.join('')}</HostedZones>` +
  `<IsTruncated>${!!next}</IsTruncated>${next ? `<NextDNSName>${next[0]}</NextDNSName><NextHostedZoneId>${next[1]}</NextHostedZoneId>` : ''}<MaxItems>100</MaxItems></ListHostedZonesByNameResponse>`

const rrset = (name: string, type: string, values: string[], ttl = 300, extra = '') =>
  `<ResourceRecordSet><Name>${name}</Name><Type>${type}</Type>${extra}${values.length ? `<TTL>${ttl}</TTL><ResourceRecords>${values.map((v) => `<ResourceRecord><Value>${v}</Value></ResourceRecord>`).join('')}</ResourceRecords>` : ''}</ResourceRecordSet>`
const aliasSet = (name: string, type: string, target: string) =>
  rrset(
    name,
    type,
    [],
    0,
    `<AliasTarget><HostedZoneId>Z2FDTNDATAQYW2</HostedZoneId><DNSName>${target}.</DNSName><EvaluateTargetHealth>false</EvaluateTargetHealth></AliasTarget>`,
  )
const rrsets = (sets: string[], next?: [string, string]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<ListResourceRecordSetsResponse ${NS}><ResourceRecordSets>${sets.join('')}</ResourceRecordSets>` +
  `<IsTruncated>${!!next}</IsTruncated>${next ? `<NextRecordName>${next[0]}</NextRecordName><NextRecordType>${next[1]}</NextRecordType>` : ''}<MaxItems>300</MaxItems></ListResourceRecordSetsResponse>`
const changeInfo = (root: string, status: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<${root} ${NS}><ChangeInfo><Id>/change/C2682N5HXP0BZ4</Id><Status>${status}</Status><SubmittedAt>2017-03-10T01:36:41.958Z</SubmittedAt></ChangeInfo></${root}>`

const ok = (xml: string): Reply => [200, xml]
const oneZone: Route = (c) =>
  c.url.pathname.endsWith('/hostedzonesbyname')
    ? ok(byName([hz('Z1', ZONE), hz('Z9', 'zzz.com')]))
    : undefined

function provider(route: Route, extra: Partial<Parameters<typeof createRoute53Provider>[0]> = {}) {
  const f = fakeFetch((c, all) => oneZone(c, all) ?? route(c, all))
  const p = createRoute53Provider({
    accessKeyId: 'AKIDEXAMPLE',
    secretAccessKey: 'secret',
    fetch: f.fetch,
    backoffMs: 0,
    pollMs: 0,
    ...extra,
  })
  return { p, calls: f.calls }
}

const sets = (...xml: string[]): RecordSet[] =>
  xml.map((x) => parseRecordSet(parseXml(x).children[0] as ReturnType<typeof parseXml>))

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('zone lookup', () => {
  it('pages ListHostedZonesByName, prefers the public zone and caches its id', async () => {
    const f = fakeFetch((c) => {
      if (c.url.pathname.endsWith('/hostedzonesbyname'))
        return c.url.searchParams.get('hostedzoneid')
          ? ok(byName([hz('ZPUB', ZONE), hz('Z9', 'zzz.com')]))
          : ok(byName([hz('ZPRIV', ZONE, true)], [`${ZONE}.`, 'ZPUB']))
      if (c.url.pathname.endsWith('/hostedzone/ZPUB/rrset')) return ok(rrsets([]))
      return undefined
    })
    const p2 = createRoute53Provider({ accessKeyId: 'a', secretAccessKey: 's', fetch: f.fetch, backoffMs: 0 })
    await p2.listRecords(ZONE)
    await p2.listRecords(ZONE)
    const lookups = f.calls.filter((c) => c.url.pathname.endsWith('/hostedzonesbyname'))
    expect(lookups).toHaveLength(2)
    expect(lookups[0]?.url.search).toBe(`?dnsname=${ZONE}&maxitems=100`)
    expect(lookups[1]?.url.searchParams.get('dnsname')).toBe(`${ZONE}.`)
    expect(lookups[1]?.url.searchParams.get('hostedzoneid')).toBe('ZPUB')
  })

  it('refuses when two public zones share the name', async () => {
    const f = fakeFetch(() => ok(byName([hz('ZA', ZONE), hz('ZB', ZONE), hz('Z9', 'zzz.com')])))
    const p = createRoute53Provider({ accessKeyId: 'a', secretAccessKey: 's', fetch: f.fetch })
    const err: NamewireError = await p.listRecords(ZONE).catch((e) => e)
    expect(err.code).toBe('CONFLICT')
    expect(err.details).toEqual(['ZA', 'ZB'])
    expect(err.fix).toMatch(/registrar/)
  })

  it('reports a missing or private-only zone as ZONE_NOT_FOUND', async () => {
    const none = fakeFetch(() => ok(byName([hz('Z9', 'zzz.com')])))
    await expect(
      createRoute53Provider({ accessKeyId: 'a', secretAccessKey: 's', fetch: none.fetch }).listRecords(ZONE),
    ).rejects.toMatchObject({ code: 'ZONE_NOT_FOUND' })
    const priv = fakeFetch(() => ok(byName([hz('ZP', ZONE, true)])))
    await expect(
      createRoute53Provider({ accessKeyId: 'a', secretAccessKey: 's', fetch: priv.fetch }).listRecords(ZONE),
    ).rejects.toMatchObject({ code: 'ZONE_NOT_FOUND', message: expect.stringMatching(/private/) })
  })

  it('lists public zones across ListHostedZones pages', async () => {
    const page = (zones: string[], next?: string) =>
      `<ListHostedZonesResponse ${NS}><HostedZones>${zones.join('')}</HostedZones><IsTruncated>${!!next}</IsTruncated>${next ? `<NextMarker>${next}</NextMarker>` : ''}<MaxItems>100</MaxItems></ListHostedZonesResponse>`
    const { p, calls } = provider((c) =>
      c.url.pathname.endsWith('/hostedzone')
        ? ok(
            c.url.searchParams.get('marker') === 'Z2'
              ? page([hz('Z2', 'b.dev'), hz('Z3', 'b.dev', true)])
              : page([hz('Z1', ZONE)], 'Z2'),
          )
        : undefined,
    )
    expect(await p.listDomains()).toEqual([{ name: ZONE }, { name: 'b.dev' }])
    expect(calls.filter((c) => c.url.pathname.endsWith('/hostedzone'))).toHaveLength(2)
  })
})

describe('reading records', () => {
  it('pages ListResourceRecordSets and maps every value into the core model, signed for us-east-1', async () => {
    const { p, calls } = provider(
      (c) => {
        if (!c.url.pathname.endsWith('/hostedzone/Z1/rrset')) return undefined
        if (c.url.searchParams.get('name'))
          return ok(
            rrsets([
              rrset(`\\052.${ZONE}.`, 'A', ['192.0.2.9']),
              rrset(`_sip._tcp.${ZONE}.`, 'SRV', ['5 10 5060 sip.rishipaul.com']),
              rrset(`www.${ZONE}.`, 'CNAME', ['rishipaul.vercel.app'], 60),
            ]),
          )
        return ok(
          rrsets(
            [
              rrset(`${ZONE}.`, 'SOA', ['ns-1.awsdns-00.com. hostmaster 1 7200 900 1209600 86400']),
              rrset(`${ZONE}.`, 'MX', ['10 mx1.mail.com.', '20 mx2.mail.com.'], 3600),
              rrset(`${ZONE}.`, 'TXT', ['"v=spf1 " "-all"', '"say \\"hi\\" caf\\303\\251"']),
              rrset(`${ZONE}.`, 'CAA', ['0 issue "letsencrypt.org"']),
              aliasSet(`cdn.${ZONE}.`, 'A', 'd111111abcdef8.cloudfront.net'),
            ],
            [`\\052.${ZONE}.`, 'A'],
          ),
        )
      },
      { sessionToken: 'tok' },
    )
    const records = await p.listRecords(ZONE)
    expect(records.map(({ id: _, ...r }) => r)).toEqual([
      { name: ZONE, type: 'MX', content: 'mx1.mail.com', priority: 10, ttl: 3600 },
      { name: ZONE, type: 'MX', content: 'mx2.mail.com', priority: 20, ttl: 3600 },
      { name: ZONE, type: 'TXT', content: 'v=spf1 -all', ttl: 300 },
      { name: ZONE, type: 'TXT', content: 'say "hi" café', ttl: 300 },
      { name: ZONE, type: 'CAA', content: '0 issue "letsencrypt.org"', ttl: 300 },
      { name: `cdn.${ZONE}`, type: 'A', content: 'd111111abcdef8.cloudfront.net' },
      { name: `*.${ZONE}`, type: 'A', content: '192.0.2.9', ttl: 300 },
      { name: `_sip._tcp.${ZONE}`, type: 'SRV', content: '10 5060 sip.rishipaul.com', priority: 5, ttl: 300 },
      { name: `www.${ZONE}`, type: 'CNAME', content: 'rishipaul.vercel.app', ttl: 60 },
    ])
    expect(records.find((r) => r.name === `cdn.${ZONE}`)?.id).toMatch(/^alias:/)

    const pages = calls.filter((c) => c.url.pathname.endsWith('/rrset'))
    expect(pages[1]?.url.search).toBe('?maxitems=300&name=%5C052.rishipaul.com.&type=A')
    const h = pages[0]?.headers ?? {}
    expect(h.authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/us-east-1\/route53\/aws4_request, SignedHeaders=host;x-amz-date;x-amz-security-token, Signature=[0-9a-f]{64}$/,
    )
    expect(h['x-amz-security-token']).toBe('tok')
  })

  it('reads the delegation set as the nameservers', async () => {
    const { p } = provider((c) =>
      c.url.pathname.endsWith('/hostedzone/Z1')
        ? ok(
            `<GetHostedZoneResponse ${NS}>${hz('Z1', ZONE)}<DelegationSet><NameServers><NameServer>ns-2048.awsdns-64.com</NameServer><NameServer>ns-2049.awsdns-65.net</NameServer></NameServers></DelegationSet></GetHostedZoneResponse>`,
          )
        : undefined,
    )
    expect(await p.getNameservers(ZONE)).toEqual(['ns-2048.awsdns-64.com', 'ns-2049.awsdns-65.net'])
  })
})

describe('record sets', () => {
  const app = rrset(`app.${ZONE}.`, 'A', ['192.0.2.1', '192.0.2.2'], 600)
  const mx = rrset(`${ZONE}.`, 'MX', ['10 mx1.mail.com.', '20 mx2.mail.com.'], 3600)
  const a = (content: string, ttl?: number) => ({
    name: `app.${ZONE}`,
    type: 'A' as const,
    content,
    ...(ttl && { ttl }),
  })

  it('keeps sibling values: changing one value rewrites the set with the others untouched', () => {
    const batch = toRecordSetChanges(
      [{ action: 'update', from: a('192.0.2.1'), to: a('192.0.2.3') }],
      sets(app, mx),
      ZONE,
    )
    expect(batch).toEqual([
      {
        action: 'DELETE',
        set: expect.objectContaining({
          rawName: `app.${ZONE}.`,
          ttl: 600,
          values: ['192.0.2.1', '192.0.2.2'],
        }),
      },
      {
        action: 'CREATE',
        set: { rawName: `app.${ZONE}.`, type: 'A', ttl: 600, values: ['192.0.2.2', '192.0.2.3'] },
      },
    ])
  })

  it('adds to an existing set exactly as Route 53 wrote the siblings, and drops a set that empties', () => {
    const batch = toRecordSetChanges(
      [
        { action: 'delete', record: a('192.0.2.1') },
        { action: 'delete', record: a('192.0.2.2') },
        { action: 'create', record: { name: ZONE, type: 'MX', content: 'mx3.mail.com', priority: 30 } },
      ],
      sets(app, mx),
      ZONE,
    )
    expect(batch.map((c) => [c.action, c.set.rawName, c.set.values])).toEqual([
      ['DELETE', `app.${ZONE}.`, ['192.0.2.1', '192.0.2.2']],
      ['DELETE', `${ZONE}.`, ['10 mx1.mail.com.', '20 mx2.mail.com.']],
      ['CREATE', `${ZONE}.`, ['10 mx1.mail.com.', '20 mx2.mail.com.', '30 mx3.mail.com']],
    ])
  })

  it('swaps A for CNAME in one batch, deletes first, and never names an untouched set', () => {
    const changes: Change[] = [
      { action: 'delete', record: a('192.0.2.1') },
      { action: 'delete', record: a('192.0.2.2') },
      {
        action: 'create',
        record: { name: `app.${ZONE}`, type: 'CNAME', content: 'rishipaul.vercel.app', ttl: 60 },
      },
    ]
    const batch = toRecordSetChanges(changes, sets(app, mx), ZONE)
    expect(batch.map((c) => `${c.action} ${c.set.type} ${c.set.rawName}`)).toEqual([
      `DELETE A app.${ZONE}.`,
      `CREATE CNAME app.${ZONE}`,
    ])
    expect(batch[1]?.set.ttl).toBe(60)
  })

  it('never modifies alias or routing-policy sets', () => {
    const alias = aliasSet(`app.${ZONE}.`, 'A', 'd111.cloudfront.net')
    const weighted = rrset(
      `api.${ZONE}.`,
      'A',
      ['192.0.2.7'],
      60,
      '<SetIdentifier>blue</SetIdentifier><Weight>10</Weight>',
    )
    expect(() =>
      toRecordSetChanges([{ action: 'delete', record: a('d111.cloudfront.net') }], sets(alias), ZONE),
    ).toThrow(expect.objectContaining({ code: 'CONFLICT', fix: expect.stringMatching(/Route 53 console/) }))
    expect(() =>
      toRecordSetChanges([{ action: 'create', record: a('192.0.2.5') }], sets(alias), ZONE),
    ).toThrow(expect.objectContaining({ code: 'CONFLICT' }))
    expect(() =>
      toRecordSetChanges(
        [{ action: 'create', record: { name: `api.${ZONE}`, type: 'A', content: '192.0.2.8' } }],
        sets(weighted),
        ZONE,
      ),
    ).toThrow(expect.objectContaining({ code: 'CONFLICT', message: expect.stringMatching(/routing-policy/) }))
  })

  it('calls a plan stale when a value it removes is gone or a value it adds is already there', () => {
    expect(() =>
      toRecordSetChanges([{ action: 'delete', record: a('192.0.2.99') }], sets(app), ZONE),
    ).toThrow(expect.objectContaining({ code: 'STALE_PLAN' }))
    expect(() => toRecordSetChanges([{ action: 'create', record: a('192.0.2.1') }], sets(app), ZONE)).toThrow(
      expect.objectContaining({ code: 'STALE_PLAN' }),
    )
  })

  it('refuses a generic ALIAS record', () => {
    expect(() =>
      toRecordSetChanges(
        [{ action: 'create', record: { name: ZONE, type: 'ALIAS', content: 'x.vercel.app' } }],
        [],
        ZONE,
      ),
    ).toThrow(expect.objectContaining({ code: 'VALIDATION' }))
  })

  it('writes the change batch in the API order: Name, Type, TTL, ResourceRecords', () => {
    expect(
      changeBatchXml([
        { action: 'DELETE', set: { rawName: `app.${ZONE}.`, type: 'A', ttl: 600, values: ['192.0.2.1'] } },
        { action: 'CREATE', set: { rawName: ZONE, type: 'TXT', ttl: 300, values: ['"a&b <c>"'] } },
      ]),
    ).toBe(
      `<?xml version="1.0" encoding="UTF-8"?>\n<ChangeResourceRecordSetsRequest ${NS}><ChangeBatch><Changes>` +
        `<Change><Action>DELETE</Action><ResourceRecordSet><Name>app.${ZONE}.</Name><Type>A</Type><TTL>600</TTL><ResourceRecords><ResourceRecord><Value>192.0.2.1</Value></ResourceRecord></ResourceRecords></ResourceRecordSet></Change>` +
        `<Change><Action>CREATE</Action><ResourceRecordSet><Name>${ZONE}</Name><Type>TXT</Type><TTL>300</TTL><ResourceRecords><ResourceRecord><Value>&quot;a&amp;b &lt;c&gt;&quot;</Value></ResourceRecord></ResourceRecords></ResourceRecordSet></Change>` +
        '</Changes></ChangeBatch></ChangeResourceRecordSetsRequest>',
    )
  })

  it('quotes, escapes and splits TXT values, and reads them back', () => {
    expect(encodeTxt('say "hi" \\ café')).toBe('"say \\"hi\\" \\\\ caf\\303\\251"')
    expect(encodeTxt('a'.repeat(300))).toBe(`"${'a'.repeat(255)}" "${'a'.repeat(45)}"`)
    expect(decodeTxt(encodeTxt('say "hi" \\ café'))).toBe('say "hi" \\ café')
    expect(encodeTxt('')).toBe('""')
  })
})

describe('applying', () => {
  const create: Change = {
    action: 'create',
    record: { name: `app.${ZONE}`, type: 'A', content: '192.0.2.5' },
  }

  function writer(
    opts: { readBack?: string[]; status?: string[]; extra?: Parameters<typeof provider>[1] } = {},
  ) {
    let written = false
    let polls = 0
    const statuses = opts.status ?? ['PENDING', 'INSYNC']
    return provider((c) => {
      if (c.url.pathname.endsWith('/hostedzone/Z1/rrset'))
        return ok(rrsets(written ? [rrset(`app.${ZONE}.`, 'A', opts.readBack ?? ['192.0.2.5'])] : []))
      if (c.method === 'POST' && c.url.pathname.endsWith('/hostedzone/Z1/rrset/')) {
        written = true
        return ok(changeInfo('ChangeResourceRecordSetsResponse', 'PENDING'))
      }
      if (c.url.pathname.endsWith('/change/C2682N5HXP0BZ4'))
        return ok(changeInfo('GetChangeResponse', statuses[Math.min(polls++, statuses.length - 1)] as string))
      return undefined
    }, opts.extra)
  }

  it('posts one signed XML batch, waits for INSYNC, then reads back', async () => {
    const { p, calls } = writer()
    await p.applyChanges(ZONE, [create])
    const post = calls.find((c) => c.method === 'POST')
    expect(post?.url.pathname).toBe('/2013-04-01/hostedzone/Z1/rrset/')
    expect(post?.headers['content-type']).toBe('application/xml')
    expect(post?.headers.authorization).toMatch(/SignedHeaders=content-type;host;x-amz-date,/)
    expect(post?.body).toContain('<Action>CREATE</Action>')
    expect(calls.filter((c) => c.url.pathname.includes('/change/'))).toHaveLength(2)
    expect(calls.at(-1)?.url.pathname).toBe('/2013-04-01/hostedzone/Z1/rrset')
  })

  it('stops waiting at the timeout without failing the accepted write', async () => {
    const { p, calls } = writer({ status: ['PENDING'], extra: { pollMs: 10, syncTimeoutMs: 25 } })
    await p.applyChanges(ZONE, [create])
    const polls = calls.filter((c) => c.url.pathname.includes('/change/')).length
    expect(polls).toBeGreaterThanOrEqual(1) // a slow machine can spend the whole window on the first poll
    expect(polls).toBeLessThanOrEqual(4)
    expect(calls.at(-1)?.url.pathname).toBe('/2013-04-01/hostedzone/Z1/rrset')
  })

  it('fails loudly when the read-back differs from what was written', async () => {
    const { p } = writer({ readBack: ['192.0.2.6'] })
    await expect(p.applyChanges(ZONE, [create])).rejects.toMatchObject({ code: 'PROVIDER_ERROR' })
  })

  it('validates read-only: rehearses the batch without posting', async () => {
    const { p, calls } = provider((c) =>
      c.url.pathname.endsWith('/rrset')
        ? ok(rrsets([aliasSet(`app.${ZONE}.`, 'A', 'd111.cloudfront.net')]))
        : undefined,
    )
    await expect(p.validateChanges?.(ZONE, [create])).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(p.applyChanges(ZONE, [create])).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('retries a throttled write, but never re-sends one after a network failure', async () => {
    let posts = 0
    const throttled = provider((c) => {
      if (c.url.pathname.endsWith('/rrset'))
        return ok(rrsets(posts > 1 ? [rrset(`app.${ZONE}.`, 'A', ['192.0.2.5'])] : []))
      if (c.method === 'POST')
        return ++posts === 1
          ? [400, errorXml('Throttling', 'Rate exceeded')]
          : ok(changeInfo('ChangeResourceRecordSetsResponse', 'INSYNC'))
      if (c.url.pathname.includes('/change/')) return ok(changeInfo('GetChangeResponse', 'INSYNC'))
      return undefined
    })
    await throttled.p.applyChanges(ZONE, [create])
    expect(posts).toBe(2)

    let sent = 0
    const f = fakeFetch(
      (c) => oneZone(c, []) ?? (c.url.pathname.endsWith('/rrset') ? ok(rrsets([])) : undefined),
    )
    const flaky = createRoute53Provider({
      accessKeyId: 'a',
      secretAccessKey: 's',
      backoffMs: 0,
      fetch: (async (u: URL, i: RequestInit = {}) => {
        if (i.method === 'POST') {
          sent++
          throw new TypeError('socket hang up')
        }
        return f.fetch(u, i)
      }) as typeof fetch,
    })
    await expect(flaky.applyChanges(ZONE, [create])).rejects.toMatchObject({ code: 'NETWORK' })
    expect(sent).toBe(1)
  })
})

describe('errors', () => {
  it.each([
    ['InvalidClientTokenId', 403, 'AUTH_FAILED', /access key ID/],
    ['SignatureDoesNotMatch', 403, 'AUTH_FAILED', /secret access key/],
    ['AccessDenied', 403, 'AUTH_FAILED', /IAM policy/],
    ['ExpiredToken', 403, 'AUTH_FAILED', /expired/],
    ['Throttling', 400, 'RATE_LIMITED', /five requests/],
    ['PriorRequestNotComplete', 400, 'RATE_LIMITED', /earlier change/],
    ['NoSuchHostedZone', 404, 'ZONE_NOT_FOUND', /namewire login/],
    ['InvalidInput', 400, 'VALIDATION', /DNS rule/],
    ['SomethingNew', 500, 'PROVIDER_ERROR', /unexpected/],
  ])('maps %s', (code, status, expected, fix) => {
    const err = route53Error(status, errorXml(code, 'msg'))
    expect(err.code).toBe(expected)
    expect(err.message).toBe('AWS Route 53 said: msg')
    expect(err.fix).toMatch(fix)
  })

  it('reads InvalidChangeBatch messages: stale, conflict or invalid', () => {
    expect(
      route53Error(
        400,
        batchErrorXml(
          "Tried to delete resource record set [name='app.rishipaul.com.', type='A'] but it was not found",
        ),
      ).code,
    ).toBe('STALE_PLAN')
    expect(
      route53Error(
        400,
        batchErrorXml(
          'RRSet of type CNAME with DNS name app.rishipaul.com. is not permitted as it conflicts with other records',
        ),
      ).code,
    ).toBe('VALIDATION')
    const conflict = route53Error(
      400,
      batchErrorXml(
        'RRSet of type MX with DNS name app.rishipaul.com. is not permitted because a conflicting RRSet of type CNAME with the same DNS name already exists',
      ),
    )
    expect(conflict.code).toBe('CONFLICT')
    expect(conflict.fix).toMatch(/new plan/)
  })

  it('surfaces auth failures from a live call, after no retries', async () => {
    const f = fakeFetch(() => [
      403,
      errorXml('InvalidClientTokenId', 'The security token included in the request is invalid.'),
    ])
    const p = createRoute53Provider({ accessKeyId: 'a', secretAccessKey: 's', fetch: f.fetch, backoffMs: 0 })
    await expect(p.listDomains()).rejects.toMatchObject({ code: 'AUTH_FAILED' })
    expect(f.calls).toHaveLength(1)
  })

  it('refuses to start without both keys and reads the standard AWS env vars', () => {
    expect(() => aws.create({ accessKeyId: 'a' })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
    expect(aws.credentials.map((c) => c.env)).toEqual([
      'AWS_ACCESS_KEY_ID',
      'AWS_SECRET_ACCESS_KEY',
      'AWS_SESSION_TOKEN',
    ])
    expect(aws.kind).toBe('provider')
  })
})

const LIVE_KEY = process.env.NAMEWIRE_LIVE_AWS_ACCESS_KEY_ID
const LIVE_SECRET = process.env.NAMEWIRE_LIVE_AWS_SECRET_ACCESS_KEY
const LIVE_ZONE = process.env.NAMEWIRE_LIVE_AWS_ZONE

describe.skipIf(!LIVE_KEY)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    const p = aws.create({
      accessKeyId: LIVE_KEY as string,
      secretAccessKey: LIVE_SECRET as string,
      ...(process.env.NAMEWIRE_LIVE_AWS_SESSION_TOKEN && {
        sessionToken: process.env.NAMEWIRE_LIVE_AWS_SESSION_TOKEN,
      }),
    })
    await runProviderContract(p, LIVE_ZONE as string)
  }, 600_000)
})
