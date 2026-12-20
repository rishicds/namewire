import {
  type Change,
  type DnsRecord,
  type Domain,
  defineProvider,
  type ErrorCode,
  isRecordType,
  type LiveRecord,
  NamewireError,
  normalizeRecord,
  type Provider,
  type RecordType,
  recordKey,
  relativeName,
} from '@rishicds/namewire-core'

const PRODUCTION = 'https://api.namecheap.com/xml.response'
const SANDBOX = 'https://api.sandbox.namecheap.com/xml.response'
const PAGE = 100

/** Every RecordType setHosts accepts. A zone holding any other type can't be written back whole. */
const WRITABLE = new Set([
  'A',
  'AAAA',
  'ALIAS',
  'CAA',
  'CNAME',
  'MX',
  'MXE',
  'NS',
  'TXT',
  'URL',
  'URL301',
  'FRAME',
])

const API_ACCESS_FIX =
  'Namecheap rejected the API key, or API access is off for this account. Namecheap only turns API access on for ' +
  'accounts with at least 20 domains, at least $50 in the account balance, or at least $50 spent in the last 2 years. ' +
  'Turn it on in Profile → Tools → Business & Dev Tools → Namecheap API Access, copy the key again, and run ' +
  '`namewire login namecheap`. Sandbox keys only work with NAMECHEAP_SANDBOX=1.'

const IP_FIX =
  "Namecheap only accepts API calls from allow-listed IPv4 addresses. Add this machine's public IPv4 in Profile → " +
  'Tools → Business & Dev Tools → Namecheap API Access → Whitelisted IPs, and give namewire that same address ' +
  '(NAMECHEAP_CLIENT_IP or `namewire login namecheap`).'

const AUTH_FIX =
  'Namecheap rejected the username or key. Run `namewire login namecheap` with your Namecheap username and the key ' +
  'from Profile → Tools → Business & Dev Tools → Namecheap API Access.'

const CUSTOM_NS_FIX =
  'Records at Namecheap only work while the domain uses Namecheap nameservers. In Domain List → Manage → ' +
  'Nameservers choose Namecheap BasicDNS (or PremiumDNS), or connect the account of the DNS host the domain uses now.'

/** One getHosts row with every attribute as Namecheap sent it, so a rewrite keeps what namewire doesn't model. */
export interface Host {
  Name: string
  Type: string
  Address: string
  MXPref?: string
  TTL?: string
  HostId?: string
  [attr: string]: string | undefined
}

interface Zone {
  hosts: Host[]
  emailType: string
}

export interface NamecheapOptions {
  apiUser: string
  apiKey: string
  /** Public IPv4 of this machine, allow-listed in the Namecheap dashboard. Namecheap requires it on every call. */
  clientIp: string
  sandbox?: boolean
  fetch?: typeof fetch
  retries?: number
  backoffMs?: number
}

export function createNamecheapProvider(opts: NamecheapOptions): Provider {
  const doFetch = opts.fetch ?? globalThis.fetch
  const retries = opts.retries ?? 3
  const backoff = opts.backoffMs ?? 500
  const url = opts.sandbox ? SANDBOX : PRODUCTION

  // POST form-encoded like Namecheap's own SDK: a whole zone in a GET query string can outgrow URL limits.
  async function call(command: string, params: Record<string, string | number> = {}): Promise<string> {
    const body = new URLSearchParams({
      ApiUser: opts.apiUser,
      ApiKey: opts.apiKey,
      UserName: opts.apiUser,
      ClientIp: opts.clientIp,
      Command: command,
    })
    for (const [k, v] of Object.entries(params)) body.set(k, String(v))

    for (let attempt = 0; ; attempt++) {
      let res: Response
      try {
        res = await doFetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body,
        })
      } catch (cause) {
        if (attempt < retries) {
          await sleep(backoff * 2 ** attempt)
          continue
        }
        throw new NamewireError('NETWORK', 'Could not reach Namecheap.', { cause })
      }
      // Namecheap signals rate limiting with HTTP 405. Every call here is safe to repeat:
      // setHosts sends the whole zone, so a resend writes the same thing.
      if ((res.status === 405 || res.status === 429 || res.status >= 500) && attempt < retries) {
        await sleep(backoff * 2 ** attempt)
        continue
      }
      const xml = await res.text()
      if (res.ok && first(xml, 'ApiResponse')?.attrs.Status?.toUpperCase() === 'OK') return xml
      throw namecheapError(res.status, xml)
    }
  }

  async function readZone(zone: string): Promise<Zone> {
    const xml = await call('namecheap.domains.dns.getHosts', splitZone(zone))
    const result = first(xml, 'DomainDNSGetHostsResult')
    if (!result) throw notUnderstood(xml)
    if (result.attrs.IsUsingOurDNS?.toLowerCase() === 'false')
      throw new NamewireError(
        'ZONE_NOT_FOUND',
        `${zone} uses custom nameservers, so its records at Namecheap are not live.`,
        { fix: CUSTOM_NS_FIX },
      )
    const hosts = elements(result.inner, 'host').map((h) => {
      const { Name, Type, Address } = h.attrs
      if (Name === undefined || !Type || Address === undefined) throw notUnderstood(xml)
      return { ...h.attrs, Name, Type, Address }
    })
    return { hosts, emailType: (result.attrs.EmailType ?? '').toUpperCase() }
  }

  return {
    id: 'namecheap',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: false,
      apexFlattening: false,
      alias: true,
      minTtl: 300,
    },

    async listDomains() {
      const out: Domain[] = []
      for (let page = 1; ; page++) {
        const xml = await call('namecheap.domains.getList', { PageSize: PAGE, Page: page })
        const domains = elements(xml, 'Domain').map((d) => d.attrs)
        for (const d of domains) {
          if (!d.Name) continue
          const expires = d.Expires && isoDate(d.Expires)
          out.push({ name: d.Name.toLowerCase(), ...(expires && { expiresAt: expires }) })
        }
        if (domains.length < PAGE) return out
      }
    },

    async listRecords(zone) {
      return (await readZone(zone)).hosts.flatMap((h) => fromNamecheap(h, zone) ?? [])
    },

    // setHosts replaces the whole zone: read, merge, write, then re-read and compare.
    async applyChanges(zone, changes) {
      if (changes.length === 0) return
      const before = await readZone(zone)
      const hosts = mergeHosts(before.hosts, changes, zone)
      const emailType = emailTypeFor(before, changes, zone)

      const params: Record<string, string> = {
        ...splitZone(zone),
        ...(emailType && { EmailType: emailType }),
      }
      hosts.forEach((h, i) => {
        const n = i + 1
        params[`HostName${n}`] = h.Name
        params[`RecordType${n}`] = h.Type
        params[`Address${n}`] = h.Address
        if (h.TTL) params[`TTL${n}`] = h.TTL
        if (h.Type.toUpperCase() === 'MX' && h.MXPref) params[`MXPref${n}`] = h.MXPref
      })
      const xml = await call('namecheap.domains.dns.setHosts', params)
      if (first(xml, 'DomainDNSSetHostsResult')?.attrs.IsSuccess?.toLowerCase() !== 'true')
        throw new NamewireError('PROVIDER_ERROR', `Namecheap did not accept the new records for ${zone}.`, {
          fix: 'Namecheap left the zone as it was. Make a new plan and try again.',
          details: xml.slice(0, 500),
        })

      let after: Zone
      try {
        after = await readZone(zone)
      } catch (cause) {
        throw new NamewireError(
          'PROVIDER_ERROR',
          `Namecheap accepted the records for ${zone}, but reading them back failed, so namewire could not confirm them.`,
          {
            cause,
            fix: 'Run `namewire status` to check the domain. `namewire undo` puts the old records back.',
          },
        )
      }
      const problems = compareHosts(hosts, after.hosts)
      if (problems.length)
        throw new NamewireError(
          'PROVIDER_ERROR',
          `Namecheap accepted the records for ${zone}, but the zone doesn't match what namewire wrote: ${problems.join('; ')}.`,
          {
            fix: 'Someone may have edited the zone at the same moment. Check Advanced DNS in Namecheap; `namewire undo` puts the old records back.',
            details: problems,
          },
        )
    },

    async getNameservers(zone) {
      const xml = await call('namecheap.domains.dns.getList', splitZone(zone))
      return elements(xml, 'Nameserver').map((n) => decode(n.inner).trim().toLowerCase())
    },
  }
}

/** Apply the plan's changes to the zone as read. Every host the plan doesn't name is kept exactly as it was. */
export function mergeHosts(current: readonly Host[], changes: readonly Change[], zone: string): Host[] {
  const unwritable = [...new Set(current.map((h) => h.Type.toUpperCase()).filter((t) => !WRITABLE.has(t)))]
  if (unwritable.length)
    throw new NamewireError(
      'PROVIDER_ERROR',
      `${zone} has ${unwritable.join(', ')} records that the Namecheap API can't write back, so namewire won't rewrite the zone.`,
      { fix: 'Make this change in Namecheap → Advanced DNS instead, or remove those records first.' },
    )
  if (current.length === 0 && changes.some((c) => c.action !== 'create'))
    throw new NamewireError(
      'PROVIDER_ERROR',
      `Namecheap returned no records for ${zone}, but the plan changes existing ones. namewire won't write.`,
      {
        fix: 'Run the command again. If it keeps happening, check Advanced DNS in Namecheap and make a new plan.',
      },
    )

  const hosts = [...current]
  for (const c of changes) {
    const from = c.action === 'delete' ? c.record : c.action === 'update' ? c.from : undefined
    const into =
      c.action === 'create'
        ? [toNamecheap(c.record, zone)]
        : c.action === 'update'
          ? [toNamecheap(c.to, zone)]
          : []
    if (!from) {
      hosts.push(...into)
      continue
    }
    const key = recordKey(normalizeRecord(from, zone))
    const i = hosts.findIndex((h) => {
      const r = fromNamecheap(h, zone)
      return r !== undefined && recordKey(r) === key
    })
    if (i < 0)
      throw new NamewireError('STALE_PLAN', `${from.type} ${from.name} is no longer in the Namecheap zone.`)
    hosts.splice(i, 1, ...into)
  }
  return hosts
}

/**
 * Namecheap keeps MX hosts only while the zone's mail mode (EmailType) is MX, and drops them silently otherwise.
 * Omitting EmailType keeps the mode, so it's only sent when the plan adds an MX record to a zone without mail.
 */
function emailTypeFor(zone: Zone, changes: readonly Change[], name: string): string | undefined {
  const addsMx = changes.some(
    (c) => (c.action === 'create' ? c.record : c.action === 'update' ? c.to : undefined)?.type === 'MX',
  )
  if (!addsMx || zone.emailType === 'MX') return undefined
  if (zone.emailType === '' || zone.emailType === 'NONE') return 'MX'
  throw new NamewireError(
    'VALIDATION',
    `${name} gets its mail from a Namecheap mail setting (${zone.emailType}). Adding an MX record would switch that off.`,
    { fix: 'In Namecheap → Advanced DNS → Mail Settings choose Custom MX, then make a new plan.' },
  )
}

/** What the zone should hold vs what Namecheap returned, compared as multisets. */
function compareHosts(wrote: readonly Host[], got: readonly Host[]): string[] {
  const count = new Map<string, number>()
  for (const h of wrote) count.set(hostKey(h), (count.get(hostKey(h)) ?? 0) + 1)
  for (const h of got) count.set(hostKey(h), (count.get(hostKey(h)) ?? 0) - 1)
  return [...count]
    .filter(([, n]) => n !== 0)
    .map(([k, n]) => `${n > 0 ? 'missing' : 'unexpected'} ${k.replaceAll('|', ' ')}`)
}

// ponytail: TTL is left out of the comparison because Namecheap reports "automatic" as its own number;
// a TTL Namecheap silently changed goes unnoticed. Compare TTLs once that number is confirmed.
const hostKey = (h: Host) => {
  const type = h.Type.toUpperCase()
  const name = h.Name.trim().toLowerCase() || '@'
  let address = h.Address.trim().replace(/\.$/, '')
  if (type === 'TXT') address = address.replace(/^"([\s\S]*)"$/, '$1')
  return [name, type, address, type === 'MX' ? Number(h.MXPref ?? 0) : ''].join('|')
}

export function fromNamecheap(h: Host, zone: string): LiveRecord | undefined {
  if (!isRecordType(h.Type)) return undefined
  const type = h.Type.toUpperCase() as RecordType
  const ttl = Number(h.TTL)
  // getHosts sends MXPref on every host; it only means something on MX.
  const priority = type === 'MX' ? Number(h.MXPref) : Number.NaN
  return normalizeRecord(
    {
      ...(h.HostId && { id: h.HostId }),
      name: h.Name,
      type,
      content: h.Address,
      ...(ttl > 0 && { ttl }),
      ...(Number.isFinite(priority) && { priority }),
    },
    zone,
  )
}

export function toNamecheap(r: DnsRecord, zone: string): Host {
  if (!WRITABLE.has(r.type))
    throw new NamewireError('VALIDATION', `The Namecheap API can't write ${r.type} records (${r.name}).`, {
      fix: `Add the ${r.type} record in Namecheap → Advanced DNS by hand.`,
    })
  return {
    // `@` is the apex; deeper names stay relative (`a.b` in rishipaul.com).
    Name: relativeName(r.name, zone),
    Type: r.type,
    // TXT goes in unquoted: Namecheap stores the value as typed.
    Address: r.content,
    ...(r.ttl !== undefined && { TTL: String(r.ttl) }),
    ...(r.type === 'MX' && { MXPref: String(r.priority ?? 10) }),
  }
}

/** `rishipaul.co.uk` → SLD `rishipaul`, TLD `co.uk`. Zones come from listDomains, so they're registered names. */
export function splitZone(zone: string): { SLD: string; TLD: string } {
  const z = zone.trim().toLowerCase().replace(/\.$/, '')
  const dot = z.indexOf('.')
  if (dot <= 0 || dot === z.length - 1)
    throw new NamewireError('VALIDATION', `"${zone}" isn't a registered domain name.`)
  return { SLD: z.slice(0, dot), TLD: z.slice(dot + 1) }
}

export function namecheapError(status: number, xml: string): NamewireError {
  const errors = elements(xml, 'Error').map((e) => ({
    number: e.attrs.Number ?? '',
    message: decode(e.inner).trim(),
  }))
  const said = errors.map((e) => e.message).join(' ') || `HTTP ${status}`
  const numbers = errors.map((e) => e.number)
  const has = (...codes: string[]) => numbers.some((n) => codes.includes(n))
  const err = (code: ErrorCode, fix?: string) =>
    new NamewireError(code, `Namecheap said: ${said}`, {
      details: errors.length ? errors : xml.slice(0, 300),
      ...(fix && { fix }),
    })

  // "API Key is invalid or API access has not been enabled" is one message for both cases.
  if (/api access/i.test(said)) return err('API_ACCESS_DISABLED', API_ACCESS_FIX)
  if (has('1011150', '1017150', '1017105') || /\bIP\b|client ?ip|request ?ip|whitelist/i.test(said))
    return err('IP_NOT_WHITELISTED', IP_FIX)
  if (status === 405 || status === 429 || /too many requests|rate limit/i.test(said))
    return err('RATE_LIMITED')
  // 1010xxx–1019xxx are the global ApiUser/ApiKey/UserName parameter errors.
  if (numbers.some((n) => /^101\d{4}$/.test(n)) || status === 401 || status === 403)
    return err('AUTH_FAILED', AUTH_FIX)
  if (has('2019166', '2016166')) return err('ZONE_NOT_FOUND')
  if (has('2030288')) return err('ZONE_NOT_FOUND', CUSTOM_NS_FIX)
  return err('PROVIDER_ERROR')
}

// ── A small XML reader: Namecheap's responses are flat elements with attributes. ──

interface Element {
  attrs: Record<string, string>
  /** Raw inner XML, entities still encoded. */
  inner: string
}

/** Every `<name …/>` or `<name …>…</name>` in `xml`. Attribute values may contain `>`. */
export function elements(xml: string, name: string): Element[] {
  const re = new RegExp(
    `<${name}((?:\\s+[\\w:.-]+\\s*=\\s*(?:"[^"]*"|'[^']*'))*)\\s*(?:/>|>([\\s\\S]*?)</${name}\\s*>)`,
    'g',
  )
  return [...xml.matchAll(re)].map((m) => ({
    attrs: Object.fromEntries(
      [...(m[1] ?? '').matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [
        a[1] as string,
        decode(a[2] ?? a[3] ?? ''),
      ]),
    ),
    inner: m[2] ?? '',
  }))
}

const first = (xml: string, name: string) => elements(xml, name)[0]

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

export const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e.startsWith('#')
      ? String.fromCodePoint(
          e[1] === 'x' || e[1] === 'X' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1)),
        )
      : (ENTITIES[e] ?? m),
  )

const notUnderstood = (xml: string) =>
  new NamewireError('PROVIDER_ERROR', "Namecheap returned a response namewire doesn't understand.", {
    details: xml.slice(0, 300),
  })

/** getList dates are `MM/DD/YYYY`. */
const isoDate = (s: string) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim())
  return m ? `${m[3]}-${(m[1] as string).padStart(2, '0')}-${(m[2] as string).padStart(2, '0')}` : s
}

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve())

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/

export const namecheap = defineProvider({
  id: 'namecheap',
  name: 'Namecheap',
  tokenUrl: 'https://ap.www.namecheap.com/settings/tools/apiaccess/',
  docsUrl: 'https://www.namecheap.com/support/api/intro/',
  scopes: ['Turn API access on', "Whitelist this machine's public IPv4 address"],
  credentials: [
    { key: 'apiUser', label: 'Namecheap username', env: 'NAMECHEAP_API_USER' },
    { key: 'apiKey', label: 'API key', secret: true, env: 'NAMECHEAP_API_KEY' },
    { key: 'clientIp', label: 'Whitelisted public IPv4 of this machine', env: 'NAMECHEAP_CLIENT_IP' },
    { key: 'sandbox', label: 'Use the Namecheap sandbox (yes/no)', optional: true, env: 'NAMECHEAP_SANDBOX' },
  ],
  setupHint:
    'API access needs 20+ domains, $50+ balance or $50+ spent in 2 years. Whitelist your IPv4 on the API Access page.',
  create: (creds) => {
    if (!creds.apiUser || !creds.apiKey || !creds.clientIp)
      throw new NamewireError(
        'NOT_CONFIGURED',
        'Namecheap needs your username, an API key and the whitelisted IPv4 address of this machine.',
      )
    if (!IPV4.test(creds.clientIp.trim()))
      throw new NamewireError('NOT_CONFIGURED', `"${creds.clientIp}" isn't an IPv4 address.`, {
        fix: 'Namecheap only allow-lists IPv4 addresses. Give namewire the public IPv4 you whitelisted.',
      })
    return createNamecheapProvider({
      apiUser: creds.apiUser,
      apiKey: creds.apiKey,
      clientIp: creds.clientIp.trim(),
      sandbox: /^(1|true|yes|on)$/i.test(creds.sandbox ?? ''),
    })
  },
})

export default namecheap
