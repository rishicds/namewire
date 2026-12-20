import type { NamewireError } from '@rishicds/namewire-core'
import { runProviderContract } from '@rishicds/namewire-core/testing'
import { describe, expect, it } from 'vitest'
import {
  createNamecheapProvider,
  elements,
  fromNamecheap,
  type Host,
  namecheap,
  splitZone,
  toNamecheap,
} from '../src/index.ts'

const ZONE = 'rishipaul.com'

type Call = { url: string; params: Record<string, string> }
type Reply = [number, string]

const envelope = (inner: string, status = 'OK') =>
  `<?xml version="1.0" encoding="utf-8"?>
<ApiResponse Status="${status}" xmlns="http://api.namecheap.com/xml.response">
  <Errors />
  <Warnings />
  <CommandResponse>${inner}</CommandResponse>
  <Server>TEST</Server>
</ApiResponse>`

const errorXml = (number: string, message: string) =>
  `<?xml version="1.0" encoding="utf-8"?>
<ApiResponse Status="ERROR" xmlns="http://api.namecheap.com/xml.response">
  <Errors><Error Number="${number}">${message}</Error></Errors>
  <Warnings />
  <RequestedCommand>namecheap.domains.dns.gethosts</RequestedCommand>
</ApiResponse>`

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

const hostsXml = (hosts: Host[], attrs = 'EmailType="MX" IsUsingOurDNS="true"') =>
  envelope(
    `<DomainDNSGetHostsResult Domain="${ZONE}" ${attrs}>${hosts
      .map(
        (h, i) =>
          `<host HostId="${h.HostId ?? 100 + i}" Name="${esc(h.Name)}" Type="${h.Type}" Address="${esc(h.Address)}" MXPref="${h.MXPref ?? 10}" TTL="${h.TTL ?? 1799}" AssociatedAppTitle="" FriendlyName="" IsActive="true" IsDDNSEnabled="false" />`,
      )
      .join('')}</DomainDNSGetHostsResult>`,
  )

/** A Namecheap that keeps one zone in memory: setHosts replaces it, getHosts reads it. */
function fakeNamecheap(
  zone: Host[],
  opts: {
    emailType?: string
    route?: (call: Call) => Reply | undefined
    /** Change what setHosts stores, e.g. to drop a host the way Namecheap drops MX outside EmailType=MX. */
    store?: (hosts: Host[]) => Host[]
  } = {},
) {
  let state = zone
  let emailType = opts.emailType ?? 'MX'
  const calls: Call[] = []
  const fetch = (async (input: string | URL, init: RequestInit = {}) => {
    const params = Object.fromEntries(new URLSearchParams(String(init.body)))
    const call = { url: String(input), params }
    calls.push(call)
    const [status, xml] = opts.route?.(call) ?? reply(params)
    return new Response(xml, { status })
  }) as typeof globalThis.fetch

  function reply(p: Record<string, string>): Reply {
    if (p.Command === 'namecheap.domains.dns.getHosts')
      return [200, hostsXml(state, `EmailType="${emailType}" IsUsingOurDNS="true"`)]
    if (p.Command === 'namecheap.domains.dns.setHosts') {
      const written: Host[] = []
      for (let n = 1; p[`RecordType${n}`]; n++)
        written.push({
          Name: p[`HostName${n}`] as string,
          Type: p[`RecordType${n}`] as string,
          Address: p[`Address${n}`] as string,
          ...(p[`TTL${n}`] && { TTL: p[`TTL${n}`] }),
          ...(p[`MXPref${n}`] && { MXPref: p[`MXPref${n}`] }),
        })
      if (p.EmailType) emailType = p.EmailType
      state = opts.store ? opts.store(written) : written
      return [
        200,
        envelope(
          `<DomainDNSSetHostsResult Domain="${ZONE}" IsSuccess="true"><Warnings /></DomainDNSSetHostsResult>`,
        ),
      ]
    }
    return [200, errorXml('5050900', 'Unhandled exceptions')]
  }

  const p = createNamecheapProvider({
    apiUser: 'rishi',
    apiKey: 'k1',
    clientIp: '192.0.2.10',
    fetch,
    backoffMs: 0,
  })
  return { p, calls, state: () => state, commands: () => calls.map((c) => c.params.Command) }
}

const existing: Host[] = [
  { Name: '@', Type: 'MX', Address: 'mx1.privateemail.com.', MXPref: '10', TTL: '1800' },
  { Name: '@', Type: 'MX', Address: 'mx2.privateemail.com.', MXPref: '20', TTL: '1800' },
  { Name: 'blog', Type: 'URL301', Address: 'https://medium.com/@rishi', TTL: '1800' },
  { Name: '@', Type: 'TXT', Address: 'v=spf1 include:spf.privateemail.com ~all', TTL: '600' },
  { Name: 'www', Type: 'CNAME', Address: 'parkingpage.namecheap.com.', TTL: '1799' },
]

describe('record mapping', () => {
  it('reads hosts into lower-case FQDNs, with MX priority only on MX', () => {
    expect(
      fromNamecheap(
        { HostId: '7', Name: '@', Type: 'A', Address: '192.0.2.1', MXPref: '10', TTL: '1800' },
        ZONE,
      ),
    ).toEqual({
      id: '7',
      name: ZONE,
      type: 'A',
      content: '192.0.2.1',
      ttl: 1800,
    })
    expect(
      fromNamecheap({ Name: '@', Type: 'MX', Address: 'mx.mail.com.', MXPref: '20' }, ZONE),
    ).toMatchObject({
      content: 'mx.mail.com',
      priority: 20,
    })
    expect(fromNamecheap({ Name: 'A.B', Type: 'cname', Address: 'x.vercel.app.' }, ZONE)).toMatchObject({
      name: `a.b.${ZONE}`,
      type: 'CNAME',
      content: 'x.vercel.app',
    })
    expect(fromNamecheap({ Name: '@', Type: 'TXT', Address: '"v=spf1 -all"' }, ZONE)).toMatchObject({
      content: 'v=spf1 -all',
    })
    expect(fromNamecheap({ Name: 'blog', Type: 'URL301', Address: 'https://x.com' }, ZONE)).toBeUndefined()
  })

  it('writes relative host names, `@` at the apex, unquoted TXT and MXPref on MX', () => {
    expect(toNamecheap({ name: ZONE, type: 'ALIAS', content: 'x.vercel.app', ttl: 300 }, ZONE)).toEqual({
      Name: '@',
      Type: 'ALIAS',
      Address: 'x.vercel.app',
      TTL: '300',
    })
    expect(toNamecheap({ name: `a.b.${ZONE}`, type: 'CNAME', content: 'x' }, ZONE)).toMatchObject({
      Name: 'a.b',
    })
    expect(toNamecheap({ name: ZONE, type: 'TXT', content: 'v=spf1 -all' }, ZONE)).toMatchObject({
      Address: 'v=spf1 -all',
    })
    expect(toNamecheap({ name: ZONE, type: 'MX', content: 'mx.mail.com', priority: 5 }, ZONE)).toMatchObject({
      MXPref: '5',
    })
    expect(() =>
      toNamecheap({ name: `_sip._tcp.${ZONE}`, type: 'SRV', content: '1 5060 sip.x.com' }, ZONE),
    ).toThrow(expect.objectContaining({ code: 'VALIDATION' }))
  })

  it('splits zones into SLD and TLD, multi-part TLDs included', () => {
    expect(splitZone('rishipaul.com')).toEqual({ SLD: 'rishipaul', TLD: 'com' })
    expect(splitZone('rishipaul.co.uk')).toEqual({ SLD: 'rishipaul', TLD: 'co.uk' })
    expect(() => splitZone('localhost')).toThrow(expect.objectContaining({ code: 'VALIDATION' }))
  })

  it('parses attributes with entities and `>` inside values', () => {
    const [h] = elements('<host Name="@" Type="TXT" Address="a &gt; b &amp; &quot;c&quot; > d" />', 'host')
    expect(h?.attrs.Address).toBe('a > b & "c" > d')
    expect(elements('<Errors><Error Number="1">x</Error></Errors>', 'Error')).toHaveLength(1)
  })
})

describe('reads', () => {
  it('posts the auth parameters and SLD/TLD to getHosts', async () => {
    const { p, calls } = fakeNamecheap(existing)
    const records = await p.listRecords('rishipaul.co.uk')
    expect(records).toHaveLength(4) // URL301 isn't modelled
    expect(calls[0]?.url).toBe('https://api.namecheap.com/xml.response')
    expect(calls[0]?.params).toMatchObject({
      ApiUser: 'rishi',
      ApiKey: 'k1',
      UserName: 'rishi',
      ClientIp: '192.0.2.10',
      Command: 'namecheap.domains.dns.getHosts',
      SLD: 'rishipaul',
      TLD: 'co.uk',
    })
  })

  it('refuses a domain on custom nameservers', async () => {
    const { p } = fakeNamecheap([], {
      route: () => [200, hostsXml([], 'EmailType="NONE" IsUsingOurDNS="false"')],
    })
    const err: NamewireError = await p.listRecords(ZONE).catch((e) => e)
    expect(err.code).toBe('ZONE_NOT_FOUND')
    expect(err.fix).toMatch(/BasicDNS/)
  })

  it('pages domains 100 at a time and reads nameservers', async () => {
    const { p, calls } = fakeNamecheap([], {
      route: ({ params }) => {
        if (params.Command === 'namecheap.domains.dns.getList')
          return [
            200,
            envelope(
              `<DomainDNSGetListResult Domain="${ZONE}" IsUsingOurDNS="true"><Nameserver>dns1.registrar-servers.com</Nameserver><Nameserver>dns2.registrar-servers.com</Nameserver></DomainDNSGetListResult>`,
            ),
          ]
        const page = Number(params.Page)
        const n = page === 1 ? 100 : 3
        const rows = Array.from(
          { length: n },
          (_, i) => `<Domain ID="${i}" Name="D${page}-${i}.com" Expires="06/02/2027" IsOurDNS="true" />`,
        )
        return [
          200,
          envelope(
            `<DomainGetListResult>${rows.join('')}</DomainGetListResult><Paging><TotalItems>103</TotalItems></Paging>`,
          ),
        ]
      },
    })
    const domains = await p.listDomains()
    expect(domains).toHaveLength(103)
    expect(domains[0]).toEqual({ name: 'd1-0.com', expiresAt: '2027-06-02' })
    expect(calls.map((c) => [c.params.Page, c.params.PageSize])).toEqual([
      ['1', '100'],
      ['2', '100'],
    ])
    expect(await p.getNameservers(ZONE)).toEqual(['dns1.registrar-servers.com', 'dns2.registrar-servers.com'])
  })

  it('uses the sandbox when asked', async () => {
    let url = ''
    const fetch = (async (input: string | URL) => {
      url = String(input)
      return new Response(hostsXml([]))
    }) as typeof globalThis.fetch
    await createNamecheapProvider({
      apiUser: 'u',
      apiKey: 'k',
      clientIp: '192.0.2.1',
      sandbox: true,
      fetch,
    }).listRecords(ZONE)
    expect(url).toBe('https://api.sandbox.namecheap.com/xml.response')
  })
})

describe('whole-zone writes', () => {
  it('merges into the zone as read: unrelated hosts keep every field', async () => {
    const ns = fakeNamecheap(existing)
    await ns.p.applyChanges(ZONE, [
      {
        action: 'update',
        from: { name: `www.${ZONE}`, type: 'CNAME', content: 'parkingpage.namecheap.com' },
        to: { name: `www.${ZONE}`, type: 'CNAME', content: 'cname.vercel-dns.com', ttl: 300 },
      },
      { action: 'create', record: { name: ZONE, type: 'A', content: '76.76.21.21' } },
    ])
    expect(ns.commands()).toEqual([
      'namecheap.domains.dns.getHosts',
      'namecheap.domains.dns.setHosts',
      'namecheap.domains.dns.getHosts',
    ])
    const set = ns.calls[1]?.params ?? {}
    expect(set).toMatchObject({ SLD: 'rishipaul', TLD: 'com' })
    expect(set.EmailType).toBeUndefined() // keeps the zone's mail mode
    expect(ns.state()).toEqual([
      { Name: '@', Type: 'MX', Address: 'mx1.privateemail.com.', MXPref: '10', TTL: '1800' },
      { Name: '@', Type: 'MX', Address: 'mx2.privateemail.com.', MXPref: '20', TTL: '1800' },
      { Name: 'blog', Type: 'URL301', Address: 'https://medium.com/@rishi', TTL: '1800' },
      { Name: '@', Type: 'TXT', Address: 'v=spf1 include:spf.privateemail.com ~all', TTL: '600' },
      { Name: 'www', Type: 'CNAME', Address: 'cname.vercel-dns.com', TTL: '300' },
      { Name: '@', Type: 'A', Address: '76.76.21.21' },
    ])
    // MXPref only goes out on MX hosts.
    expect(set.MXPref3).toBeUndefined()
  })

  it('deletes only the matching host', async () => {
    const ns = fakeNamecheap(existing)
    await ns.p.applyChanges(ZONE, [
      {
        action: 'delete',
        record: { name: ZONE, type: 'TXT', content: 'v=spf1 include:spf.privateemail.com ~all' },
      },
    ])
    expect(ns.state().map((h) => h.Type)).toEqual(['MX', 'MX', 'URL301', 'CNAME'])
  })

  it('does not write when the first read fails', async () => {
    const ns = fakeNamecheap(existing, {
      route: ({ params }) =>
        params.Command === 'namecheap.domains.dns.getHosts'
          ? [200, errorXml('1011150', 'Invalid request IP: 203.0.113.9')]
          : undefined,
    })
    await expect(
      ns.p.applyChanges(ZONE, [
        { action: 'create', record: { name: ZONE, type: 'A', content: '76.76.21.21' } },
      ]),
    ).rejects.toMatchObject({ code: 'IP_NOT_WHITELISTED' })
    expect(ns.commands()).toEqual(['namecheap.domains.dns.getHosts'])
  })

  it('does not write when the read comes back empty but the plan changes existing records', async () => {
    const ns = fakeNamecheap([])
    await expect(
      ns.p.applyChanges(ZONE, [
        {
          action: 'delete',
          record: { name: `www.${ZONE}`, type: 'CNAME', content: 'parkingpage.namecheap.com' },
        },
      ]),
    ).rejects.toMatchObject({ code: 'PROVIDER_ERROR' })
    expect(ns.commands()).not.toContain('namecheap.domains.dns.setHosts')
  })

  it('reports a stale plan when the record to change is gone', async () => {
    const ns = fakeNamecheap(existing)
    await expect(
      ns.p.applyChanges(ZONE, [
        { action: 'delete', record: { name: `app.${ZONE}`, type: 'A', content: '192.0.2.1' } },
      ]),
    ).rejects.toMatchObject({ code: 'STALE_PLAN' })
    expect(ns.commands()).not.toContain('namecheap.domains.dns.setHosts')
  })

  it('refuses to rewrite a zone holding a type setHosts cannot send back', async () => {
    const ns = fakeNamecheap([...existing, { Name: '_sip._tcp', Type: 'SRV', Address: '10 5060 sip.x.com' }])
    await expect(
      ns.p.applyChanges(ZONE, [
        { action: 'create', record: { name: ZONE, type: 'A', content: '76.76.21.21' } },
      ]),
    ).rejects.toThrow(/SRV/)
    expect(ns.commands()).not.toContain('namecheap.domains.dns.setHosts')
  })

  it('fails loudly when the re-read does not match what was written', async () => {
    // Someone else's edit, or Namecheap dropping a host, between write and re-read.
    const ns = fakeNamecheap(existing, { store: (hosts) => hosts.filter((h) => h.Type !== 'TXT') })
    const err: NamewireError = await ns.p
      .applyChanges(ZONE, [{ action: 'create', record: { name: ZONE, type: 'A', content: '76.76.21.21' } }])
      .catch((e) => e)
    expect(err.code).toBe('PROVIDER_ERROR')
    expect(err.message).toMatch(/missing @ TXT v=spf1/)
    expect(err.fix).toMatch(/namewire undo/)
  })

  it('fails when setHosts answers IsSuccess="false"', async () => {
    const ns = fakeNamecheap(existing, {
      route: ({ params }) =>
        params.Command === 'namecheap.domains.dns.setHosts'
          ? [200, envelope(`<DomainDNSSetHostsResult Domain="${ZONE}" IsSuccess="false" />`)]
          : undefined,
    })
    await expect(
      ns.p.applyChanges(ZONE, [
        { action: 'create', record: { name: ZONE, type: 'A', content: '76.76.21.21' } },
      ]),
    ).rejects.toMatchObject({ code: 'PROVIDER_ERROR' })
    expect(ns.commands()).toHaveLength(2)
  })

  it('switches a zone without mail to EmailType=MX when the plan adds an MX record', async () => {
    const ns = fakeNamecheap([], { emailType: 'NONE' })
    await ns.p.applyChanges(ZONE, [
      { action: 'create', record: { name: ZONE, type: 'MX', content: 'mx.mail.com', priority: 10 } },
    ])
    expect(ns.calls[1]?.params).toMatchObject({ EmailType: 'MX', RecordType1: 'MX', MXPref1: '10' })
  })

  it('refuses to add MX over a Namecheap mail setting', async () => {
    const ns = fakeNamecheap([], { emailType: 'FWD' })
    await expect(
      ns.p.applyChanges(ZONE, [
        { action: 'create', record: { name: ZONE, type: 'MX', content: 'mx.mail.com' } },
      ]),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
    expect(ns.commands()).not.toContain('namecheap.domains.dns.setHosts')
  })
})

describe('errors', () => {
  const fails = (status: number, xml: string) =>
    fakeNamecheap([], { route: () => [status, xml] }).p.listRecords(ZONE)

  it('maps a disabled API to API_ACCESS_DISABLED with the account criteria in the fix', async () => {
    const err: NamewireError = await fails(
      200,
      errorXml('1011102', 'API Key is invalid or API access has not been enabled'),
    ).catch((e) => e)
    expect(err.code).toBe('API_ACCESS_DISABLED')
    expect(err.fix).toMatch(/20 domains/)
    expect(err.fix).toMatch(/\$50/)
  })

  it('maps the IP allow-list to IP_NOT_WHITELISTED', async () => {
    const err: NamewireError = await fails(200, errorXml('1011150', 'Invalid request IP: 203.0.113.9')).catch(
      (e) => e,
    )
    expect(err.code).toBe('IP_NOT_WHITELISTED')
    expect(err.fix).toMatch(/Whitelisted IPs/)
    await expect(
      fails(200, errorXml('1017105', 'Parameter ClientIP is disabled or locked')),
    ).rejects.toMatchObject({
      code: 'IP_NOT_WHITELISTED',
    })
  })

  it('maps bad usernames and keys to AUTH_FAILED', async () => {
    await expect(fails(200, errorXml('1010101', 'Parameter APIUser is missing'))).rejects.toMatchObject({
      code: 'AUTH_FAILED',
    })
    await expect(fails(200, errorXml('1016103', 'Parameter UserName is unauthorized'))).rejects.toMatchObject(
      {
        code: 'AUTH_FAILED',
      },
    )
  })

  it('retries HTTP 405 (Namecheap rate limit) and then reports RATE_LIMITED', async () => {
    const ns = fakeNamecheap([], { route: () => [405, ''] })
    await expect(ns.p.listRecords(ZONE)).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    expect(ns.calls).toHaveLength(4)
    await expect(fails(200, errorXml('500000', 'Too many requests'))).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    })
  })

  it('maps unknown domains to ZONE_NOT_FOUND', async () => {
    await expect(fails(200, errorXml('2019166', 'Domain not found'))).rejects.toMatchObject({
      code: 'ZONE_NOT_FOUND',
    })
    await expect(
      fails(
        200,
        errorXml('2030288', 'Cannot complete this command as this domain is not using proper DNS servers'),
      ),
    ).rejects.toMatchObject({ code: 'ZONE_NOT_FOUND' })
  })

  it('refuses to start without credentials or with a non-IPv4 client IP', () => {
    expect(() => namecheap.create({ apiUser: 'u', apiKey: 'k' })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
    expect(() => namecheap.create({ apiUser: 'u', apiKey: 'k', clientIp: '2001:db8::1' })).toThrow(
      expect.objectContaining({ code: 'NOT_CONFIGURED' }),
    )
  })
})

const LIVE_KEY = process.env.NAMEWIRE_LIVE_NAMECHEAP_API_KEY

describe.skipIf(!LIVE_KEY)('live contract', () => {
  it('lists, creates, updates and deletes a record', async () => {
    const env = process.env
    await runProviderContract(
      namecheap.create({
        apiUser: env.NAMEWIRE_LIVE_NAMECHEAP_API_USER ?? '',
        apiKey: LIVE_KEY as string,
        clientIp: env.NAMEWIRE_LIVE_NAMECHEAP_CLIENT_IP ?? '',
        sandbox: env.NAMEWIRE_LIVE_NAMECHEAP_SANDBOX ?? '',
      }),
      env.NAMEWIRE_LIVE_NAMECHEAP_ZONE ?? '',
    )
  }, 120_000)
})
