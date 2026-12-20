import {
  type Change,
  type DnsRecord,
  defineProvider,
  type ErrorCode,
  isRecordType,
  type LiveRecord,
  NamewireError,
  normalizeRecord,
  type Provider,
  type RecordType,
  recordKey,
} from '@rishicds/namewire-core'
import { type AwsCredentials, canonicalQuery, signV4 } from './sigv4.ts'

export { signV4 } from './sigv4.ts'

// Route 53 is global: one endpoint, signed for us-east-1.
const ENDPOINT = 'https://route53.amazonaws.com/2013-04-01'
const XMLNS = 'https://route53.amazonaws.com/doc/2013-04-01/'
const RETRIES = 3
const DEFAULT_TTL = 300
const CONSOLE = 'https://console.aws.amazon.com/route53/v2/hostedzones'

// ── XML: Route 53 speaks it both ways ─────────────────────────────────────────

export interface XmlNode {
  name: string
  text: string
  children: XmlNode[]
}

/** Just enough XML for Route 53's responses: elements, text and entities. No CDATA or DTDs. */
export function parseXml(xml: string): XmlNode {
  const root: XmlNode = { name: '#root', text: '', children: [] }
  const stack = [root]
  for (const m of xml.matchAll(/<(\/?)([A-Za-z_][\w.:-]*)[^>]*?(\/?)>|<[?!][\s\S]*?>|([^<]+)/g)) {
    const top = stack[stack.length - 1] as XmlNode
    if (m[4] !== undefined) top.text += unescapeXml(m[4])
    else if (m[2] && m[1]) {
      if (stack.length > 1) stack.pop()
    } else if (m[2]) {
      const node = { name: m[2], text: '', children: [] }
      top.children.push(node)
      if (!m[3]) stack.push(node)
    }
  }
  return root
}

const unescapeXml = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (_, e: string) => {
    if (e[0] === '#')
      return String.fromCodePoint(e[1] === 'x' ? Number.parseInt(e.slice(2), 16) : Number(e.slice(1)))
    return { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[e.toLowerCase()] ?? ''
  })
const escapeXml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)

/** Direct children only, so a nested `<Name>` (e.g. inside Features) never shadows the zone's. */
const kids = (n: XmlNode | undefined, name: string) => n?.children.filter((c) => c.name === name) ?? []
const kid = (n: XmlNode | undefined, name: string) => kids(n, name)[0]
const val = (n: XmlNode | undefined, name: string) => kid(n, name)?.text.trim()
const path = (n: XmlNode | undefined, ...names: string[]) =>
  names.reduce<XmlNode | undefined>((acc, name) => kid(acc, name), n)
const descendants = (n: XmlNode, name: string): XmlNode[] =>
  n.children.flatMap((c) => [...(c.name === name ? [c] : []), ...descendants(c, name)])

// ── Names and values ──────────────────────────────────────────────────────────

/** Route 53 returns `\052` for `*` and octal escapes for other non-hostname characters. */
export const decodeName = (name: string) =>
  name
    .replace(/\\(\d{3})/g, (_, o: string) => String.fromCharCode(Number.parseInt(o, 8)))
    .toLowerCase()
    .replace(/\.$/, '')

/** `"v=spf1 " "-all"` → `v=spf1 -all`, undoing `\"`, `\\` and `\ooo` (UTF-8 bytes). */
export function decodeTxt(value: string): string {
  const parts = value.match(/"((?:[^"\\]|\\.)*)"/g)
  if (!parts) return value
  const bytes: number[] = []
  for (const part of parts) {
    for (const m of part.slice(1, -1).matchAll(/\\(\d{3})|\\([\s\S])|([\s\S])/g)) {
      if (m[1]) bytes.push(Number.parseInt(m[1], 8))
      else bytes.push(...new TextEncoder().encode(m[2] ?? m[3]))
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes))
}

/** Quoted strings of at most 255 bytes; `"` and `\` escaped, non-printable bytes as `\ooo`. */
export function encodeTxt(content: string): string {
  const bytes = new TextEncoder().encode(content)
  const chunks: string[] = []
  for (let i = 0; i < bytes.length || i === 0; i += 255) {
    let s = ''
    for (const b of bytes.subarray(i, i + 255)) {
      if (b === 0x22 || b === 0x5c) s += `\\${String.fromCharCode(b)}`
      else if (b >= 0x20 && b < 0x7f) s += String.fromCharCode(b)
      else s += `\\${b.toString(8).padStart(3, '0')}`
    }
    chunks.push(`"${s}"`)
  }
  return chunks.join(' ')
}

/** One Route 53 value in the core model. MX and SRV carry their priority first. */
function fromValue(type: RecordType, value: string): { content: string; priority?: number } {
  if (type === 'TXT') return { content: decodeTxt(value) }
  const m = /^(\d+)\s+([\s\S]*)$/.exec(value.trim())
  if ((type === 'MX' || type === 'SRV') && m) return { priority: Number(m[1]), content: m[2] as string }
  return { content: value }
}

export function toValue(r: DnsRecord): string {
  switch (r.type) {
    case 'MX':
    case 'SRV':
      return `${r.priority ?? 0} ${r.content}`
    case 'TXT':
      return encodeTxt(r.content)
    case 'ALIAS':
      throw new NamewireError('VALIDATION', `Route 53 can't write a generic ALIAS record for ${r.name}.`, {
        fix: 'Route 53 aliases only point at AWS resources. Point www (a CNAME) at your site instead and redirect the root to it.',
      })
    default:
      return r.content
  }
}

// ── Record sets ───────────────────────────────────────────────────────────────

export interface RecordSet {
  /** As Route 53 returned it (escapes and trailing dot kept), so a DELETE matches exactly. */
  rawName: string
  name: string
  type: string
  ttl?: number
  values: string[]
  /** Alias target, if this is a Route 53 alias. */
  alias?: string
  /** Weighted, latency, failover, health-checked…: more than name, type, TTL and values. */
  policy?: string
}

export function parseRecordSet(n: XmlNode): RecordSet {
  const rawName = val(n, 'Name') ?? ''
  const ttl = val(n, 'TTL')
  const alias = val(kid(n, 'AliasTarget'), 'DNSName')
  const policy = ['SetIdentifier', 'HealthCheckId', 'TrafficPolicyInstanceId'].find((k) => kid(n, k))
  return {
    rawName,
    name: decodeName(rawName),
    type: (val(n, 'Type') ?? '').toUpperCase(),
    ...(ttl !== undefined && { ttl: Number(ttl) }),
    values: kids(kid(n, 'ResourceRecords'), 'ResourceRecord').map((r) => val(r, 'Value') ?? ''),
    ...(alias !== undefined && { alias: decodeName(alias) }),
    ...(policy && { policy: `${policy}=${val(n, policy)}` }),
  }
}

const isReadOnly = (s: RecordSet) => s.alias !== undefined || s.policy !== undefined

/** Every record in a set, in the core model. Alias and routing-policy sets come out read-only. */
export function fromRecordSet(s: RecordSet, zone: string): LiveRecord[] {
  if (!isRecordType(s.type)) return []
  const type = s.type as RecordType
  const kind = s.alias !== undefined ? 'alias' : s.policy ? 'policy' : 'set'
  const contents = s.alias !== undefined ? [{ content: s.alias }] : s.values.map((v) => fromValue(type, v))
  return contents.map((c) =>
    normalizeRecord(
      {
        id: `${kind}:${s.name}:${type}${s.policy ? `:${s.policy}` : ''}:${c.content}`,
        name: s.name,
        type,
        content: c.content,
        ...(s.ttl !== undefined && { ttl: s.ttl }),
        ...(c.priority !== undefined && { priority: c.priority }),
      },
      zone,
    ),
  )
}

export interface RecordSetChange {
  action: 'CREATE' | 'DELETE'
  set: Pick<RecordSet, 'rawName' | 'type' | 'ttl' | 'values'>
}

/**
 * Turn namewire's per-record changes into whole record-set changes. Each touched set is deleted exactly
 * as it is now and created again with its new values, so sibling values survive and sets the plan didn't
 * name are never in the batch. Deletes go first, so an A → CNAME swap at one name is one atomic batch.
 */
export function toRecordSetChanges(
  changes: readonly Change[],
  current: readonly RecordSet[],
  zone: string,
): RecordSetChange[] {
  const ops = changes.flatMap((c) =>
    c.action === 'update'
      ? [
          { del: true, record: c.from },
          { del: false, record: c.to },
        ]
      : [{ del: c.action === 'delete', record: c.record }],
  )
  const groups = new Map<string, typeof ops>()
  for (const op of ops) {
    const key = `${op.record.name}|${op.record.type}`
    groups.set(key, [...(groups.get(key) ?? []), op])
  }

  const deletes: RecordSetChange[] = []
  const creates: RecordSetChange[] = []
  for (const [key, group] of groups) {
    const [name, type] = key.split('|') as [string, RecordType]
    const sets = current.filter((s) => s.name === name && s.type === type)
    const locked = sets.find(isReadOnly)
    if (locked) {
      const what =
        locked.alias !== undefined ? `a Route 53 alias to ${locked.alias}` : 'a routing-policy record'
      throw new NamewireError('CONFLICT', `${name} ${type} is ${what}, which namewire never changes.`, {
        fix: `Remove or change that record yourself in the Route 53 console (${CONSOLE}), then make a new plan.`,
        details: locked,
      })
    }
    const set = sets[0]
    // Keep each sibling's value exactly as Route 53 has it; only values the plan adds are re-encoded.
    const values = (set?.values ?? []).map((raw) => ({ raw, key: recordKey(fromRaw(name, type, raw, zone)) }))
    let ttl: number | undefined
    for (const { del, record } of group) {
      const k = recordKey(normalizeRecord(record, zone))
      const at = values.findIndex((v) => v.key === k)
      if (del ? at < 0 : at >= 0)
        throw new NamewireError(
          'STALE_PLAN',
          `${record.name} ${record.type} ${record.content} is ${del ? 'no longer' : 'already'} in Route 53.`,
        )
      if (del) values.splice(at, 1)
      else {
        values.push({ raw: toValue(record), key: k })
        ttl ??= record.ttl
      }
    }
    ttl ??= set?.ttl ?? DEFAULT_TTL
    if (set) deletes.push({ action: 'DELETE', set })
    if (values.length)
      creates.push({
        action: 'CREATE',
        set: { rawName: set?.rawName ?? name, type, ttl, values: values.map((v) => v.raw) },
      })
  }
  return [...deletes, ...creates]
}

const fromRaw = (name: string, type: RecordType, raw: string, zone: string) =>
  normalizeRecord({ name, type, ...fromValue(type, raw) }, zone)

/** Element order follows the API's basic syntax: Name, Type, TTL, ResourceRecords. */
export const changeBatchXml = (changes: readonly RecordSetChange[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<ChangeResourceRecordSetsRequest xmlns="${XMLNS}"><ChangeBatch><Changes>${changes
    .map(
      ({ action, set }) =>
        `<Change><Action>${action}</Action><ResourceRecordSet><Name>${escapeXml(set.rawName)}</Name><Type>${set.type}</Type>` +
        `<TTL>${set.ttl ?? DEFAULT_TTL}</TTL><ResourceRecords>${set.values
          .map((v) => `<ResourceRecord><Value>${escapeXml(v)}</Value></ResourceRecord>`)
          .join('')}</ResourceRecords></ResourceRecordSet></Change>`,
    )
    .join('')}</Changes></ChangeBatch></ChangeResourceRecordSetsRequest>`

// ── Errors ────────────────────────────────────────────────────────────────────

const FIXES: Record<string, [ErrorCode, string?]> = {
  InvalidClientTokenId: [
    'AUTH_FAILED',
    "AWS doesn't recognise this access key ID. Check it was copied whole and is still active (IAM → Users → Security credentials), then run `namewire login aws`.",
  ],
  UnrecognizedClientException: ['AUTH_FAILED'],
  SignatureDoesNotMatch: [
    'AUTH_FAILED',
    "The secret access key doesn't match the access key ID. Paste the secret again with `namewire login aws` (AWS shows it once, when the key is made), and check this computer's clock is right.",
  ],
  IncompleteSignature: ['AUTH_FAILED'],
  ExpiredToken: [
    'AUTH_FAILED',
    'These temporary AWS credentials have expired. Get fresh ones (for example `aws sso login`) and set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and AWS_SESSION_TOKEN again.',
  ],
  AccessDenied: [
    'AUTH_FAILED',
    "The key works, but its IAM policy doesn't allow this Route 53 action on this hosted zone. Attach the policy from the @rishicds/namewire-provider-aws README to the user or role.",
  ],
  Throttling: [
    'RATE_LIMITED',
    'Route 53 allows about five requests a second per AWS account. Wait a minute and run the command again.',
  ],
  PriorRequestNotComplete: [
    'RATE_LIMITED',
    'Route 53 is still applying an earlier change to this hosted zone. Wait a minute and run the command again.',
  ],
  NoSuchHostedZone: ['ZONE_NOT_FOUND'],
  InvalidInput: ['VALIDATION'],
  InvalidDomainName: ['VALIDATION'],
}
FIXES.ExpiredTokenException = FIXES.ExpiredToken as [ErrorCode, string]
FIXES.AccessDeniedException = FIXES.AccessDenied as [ErrorCode, string]
FIXES.NotAuthorized = FIXES.AccessDenied as [ErrorCode, string]
FIXES.ThrottlingException = FIXES.Throttling as [ErrorCode, string]

/** Route 53 errors come as `<ErrorResponse><Error><Code>` or, for bad batches, `<InvalidChangeBatch><Messages>`. */
export function route53Error(status: number, body: string): NamewireError {
  const doc = parseXml(body)
  const root = doc.children[0]
  const code =
    val(path(root, 'Error'), 'Code') ?? (root?.name === 'InvalidChangeBatch' ? root.name : undefined)
  const messages = descendants(doc, 'Message').map((m) => m.text.trim())
  const said = messages.join(' ') || code || body.slice(0, 200) || `HTTP ${status}`
  const message = `AWS Route 53 said: ${said}`
  const details = { status, code, messages }

  if (code === 'InvalidChangeBatch') {
    if (/not found|do not match/i.test(said)) return new NamewireError('STALE_PLAN', message, { details })
    if (/conflicting|already exists/i.test(said))
      return new NamewireError('CONFLICT', message, {
        details,
        fix: 'Another record already uses this name in Route 53. Make a new plan; if it says the same, remove the other record in the Route 53 console first.',
      })
    return new NamewireError('VALIDATION', message, { details })
  }
  const known = code ? FIXES[code] : undefined
  if (known) return new NamewireError(known[0], message, { details, ...(known[1] && { fix: known[1] }) })
  if (status === 401 || status === 403)
    return new NamewireError('AUTH_FAILED', message, { details, fix: FIXES.AccessDenied?.[1] })
  if (status === 429) return new NamewireError('RATE_LIMITED', message, { details })
  return new NamewireError('PROVIDER_ERROR', message, { details })
}

// ── The provider ──────────────────────────────────────────────────────────────

export interface Route53Options extends AwsCredentials {
  fetch?: typeof fetch
  /** Base backoff for retries, in ms. Tests set 0. */
  backoffMs?: number
  /** How often to ask GetChange whether a write is INSYNC, in ms. */
  pollMs?: number
  /** Stop waiting for INSYNC after this long; the write is already accepted, so this is not an error. */
  syncTimeoutMs?: number
}

interface HostedZone {
  id: string
  name: string
  private: boolean
}

const parseZone = (n: XmlNode): HostedZone => ({
  id: (val(n, 'Id') ?? '').replace(/^\/hostedzone\//, ''),
  name: decodeName(val(n, 'Name') ?? ''),
  private: val(kid(n, 'Config'), 'PrivateZone') === 'true',
})

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve())

export function createRoute53Provider(opts: Route53Options): Provider {
  const doFetch = opts.fetch ?? globalThis.fetch
  const backoff = opts.backoffMs ?? 500
  const pollMs = opts.pollMs ?? 5000
  const syncTimeoutMs = opts.syncTimeoutMs ?? 120_000
  const credentials: AwsCredentials = {
    accessKeyId: opts.accessKeyId,
    secretAccessKey: opts.secretAccessKey,
    ...(opts.sessionToken && { sessionToken: opts.sessionToken }),
  }
  const zoneIds = new Map<string, string>()

  async function call(
    method: 'GET' | 'POST',
    route: string,
    query: Record<string, string | number | undefined> = {},
    body?: string,
  ): Promise<XmlNode> {
    const url = new URL(`${ENDPOINT}${route}`)
    url.search = canonicalQuery(
      Object.entries(query).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)] as const])),
    )
    for (let attempt = 0; ; attempt++) {
      const headers = await signV4({
        method,
        url,
        headers: body === undefined ? {} : { 'content-type': 'application/xml' },
        body: body ?? '',
        region: 'us-east-1',
        service: 'route53',
        credentials,
        date: new Date(),
      })
      let res: Response
      try {
        res = await doFetch(url, { method, headers, ...(body !== undefined && { body }) })
      } catch (cause) {
        // A write that may have reached AWS is never re-sent: the plan's CREATE would then fail confusingly.
        if (method === 'GET' && attempt < RETRIES) {
          await sleep(backoff * 2 ** attempt)
          continue
        }
        throw new NamewireError('NETWORK', 'Could not reach AWS Route 53.', { cause })
      }
      const text = await res.text()
      if (res.ok) return parseXml(text)
      const err = route53Error(res.status, text)
      // Throttled requests were refused, so even a write is safe to send again.
      const retry = err.code === 'RATE_LIMITED' || (method === 'GET' && res.status >= 500)
      if (retry && attempt < RETRIES) {
        await sleep(backoff * 2 ** attempt)
        continue
      }
      throw err
    }
  }

  async function zoneId(zone: string): Promise<string> {
    const cached = zoneIds.get(zone)
    if (cached) return cached
    const found: HostedZone[] = []
    let query: Record<string, string | number | undefined> = { dnsname: zone, maxitems: 100 }
    for (;;) {
      const res = kid(await call('GET', '/hostedzonesbyname', query), 'ListHostedZonesByNameResponse')
      const page = kids(kid(res, 'HostedZones'), 'HostedZone').map(parseZone)
      found.push(...page.filter((z) => z.name === zone))
      // Sorted by name, so once another name shows up there are no more zones called `zone`.
      if (page.some((z) => z.name !== zone) || val(res, 'IsTruncated') !== 'true') break
      query = { dnsname: val(res, 'NextDNSName'), hostedzoneid: val(res, 'NextHostedZoneId'), maxitems: 100 }
    }
    const pub = found.filter((z) => !z.private)
    if (pub.length > 1)
      throw new NamewireError(
        'CONFLICT',
        `This AWS account has ${pub.length} public hosted zones named ${zone}.`,
        {
          fix: `Only one of them is live: the one whose NS records your registrar uses. Delete the others in the Route 53 console (${CONSOLE}), then run the command again.`,
          details: pub.map((z) => z.id),
        },
      )
    const only = pub[0]
    if (!only)
      throw new NamewireError(
        'ZONE_NOT_FOUND',
        found.length
          ? `Route 53 only has a private hosted zone for ${zone}; private zones aren't visible on the internet.`
          : `Route 53 has no hosted zone ${zone} for this key.`,
        {
          ...(found.length && {
            fix: `Create a public hosted zone for ${zone} in Route 53, or log in to the account that has one.`,
          }),
        },
      )
    zoneIds.set(zone, only.id)
    return only.id
  }

  async function recordSets(id: string): Promise<RecordSet[]> {
    const out: RecordSet[] = []
    let query: Record<string, string | number | undefined> = { maxitems: 300 }
    for (;;) {
      const res = kid(await call('GET', `/hostedzone/${id}/rrset`, query), 'ListResourceRecordSetsResponse')
      out.push(...kids(kid(res, 'ResourceRecordSets'), 'ResourceRecordSet').map(parseRecordSet))
      if (val(res, 'IsTruncated') !== 'true') return out
      query = {
        maxitems: 300,
        name: val(res, 'NextRecordName'),
        type: val(res, 'NextRecordType'),
        identifier: val(res, 'NextRecordIdentifier'),
      }
    }
  }

  async function waitInSync(changeId: string) {
    const deadline = Date.now() + syncTimeoutMs
    for (;;) {
      const res = await call('GET', `/change/${changeId}`)
      if (val(path(res, 'GetChangeResponse', 'ChangeInfo'), 'Status') === 'INSYNC') return
      // ponytail: past the deadline the write is accepted but not yet on every Route 53 server; verify catches up.
      if (Date.now() + pollMs > deadline) return
      await sleep(pollMs)
    }
  }

  return {
    id: 'aws',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: false,
      apexFlattening: false,
      alias: false,
      minTtl: 0,
    },

    async listDomains() {
      const names = new Set<string>()
      let marker: string | undefined
      for (;;) {
        const res = kid(
          await call('GET', '/hostedzone', { marker, maxitems: 100 }),
          'ListHostedZonesResponse',
        )
        for (const z of kids(kid(res, 'HostedZones'), 'HostedZone').map(parseZone))
          if (!z.private) names.add(z.name)
        marker = val(res, 'NextMarker')
        if (val(res, 'IsTruncated') !== 'true' || !marker) return [...names].map((name) => ({ name }))
      }
    },

    async listRecords(zone) {
      return (await recordSets(await zoneId(zone))).flatMap((s) => fromRecordSet(s, zone))
    },

    // Read-only rehearsal: refuses alias and routing-policy sets, and stale plans, before the user says yes.
    async validateChanges(zone, changes) {
      toRecordSetChanges(changes, await recordSets(await zoneId(zone)), zone)
    },

    async applyChanges(zone, changes) {
      if (changes.length === 0) return
      const id = await zoneId(zone)
      const batch = toRecordSetChanges(changes, await recordSets(id), zone)
      if (batch.length === 0) return
      const res = await call('POST', `/hostedzone/${id}/rrset/`, {}, changeBatchXml(batch))
      const changeId = val(path(res, 'ChangeResourceRecordSetsResponse', 'ChangeInfo'), 'Id')
      if (changeId) await waitInSync(changeId.replace(/^\/change\//, ''))

      // Re-read and compare: every set we wrote is there with exactly our values; every set we only removed is gone.
      const after = await recordSets(id)
      const keys = (name: string, type: string, values: readonly string[]) =>
        values
          .map((v) => recordKey(fromRaw(name, type as RecordType, v, zone)))
          .sort()
          .join('\n')
      const written = new Map(batch.map((c) => [`${decodeName(c.set.rawName)}|${c.set.type}`, c]))
      for (const [key, c] of written) {
        const [name = '', type = ''] = key.split('|')
        const live = after.find((s) => `${s.name}|${s.type}` === key)
        const ok =
          c.action === 'DELETE'
            ? !live
            : !!live && keys(name, type, live.values) === keys(name, type, c.set.values)
        if (!ok)
          throw new NamewireError(
            'PROVIDER_ERROR',
            `Route 53 accepted the change, but ${key} doesn't read back as written.`,
            {
              fix: 'Run `namewire status` to see what is live, then make a new plan.',
              details: { wrote: c, live },
            },
          )
      }
    },

    async getNameservers(zone) {
      const res = await call('GET', `/hostedzone/${await zoneId(zone)}`)
      return kids(path(res, 'GetHostedZoneResponse', 'DelegationSet', 'NameServers'), 'NameServer').map((n) =>
        decodeName(n.text.trim()),
      )
    },
  }
}

export const aws = defineProvider({
  id: 'aws',
  name: 'AWS Route 53',
  tokenUrl: 'https://console.aws.amazon.com/iam/home#/users',
  docsUrl: 'https://docs.aws.amazon.com/Route53/latest/APIReference/API_ChangeResourceRecordSets.html',
  scopes: [
    'route53:ListHostedZones',
    'route53:ListHostedZonesByName',
    'route53:GetHostedZone (your hosted zone)',
    'route53:ListResourceRecordSets (your hosted zone)',
    'route53:ChangeResourceRecordSets (your hosted zone)',
    'route53:GetChange',
  ],
  credentials: [
    { key: 'accessKeyId', label: 'Access key ID', env: 'AWS_ACCESS_KEY_ID' },
    { key: 'secretAccessKey', label: 'Secret access key', secret: true, env: 'AWS_SECRET_ACCESS_KEY' },
    {
      key: 'sessionToken',
      label: 'Session token (temporary credentials only)',
      secret: true,
      optional: true,
      env: 'AWS_SESSION_TOKEN',
    },
  ],
  setupHint:
    'Give the IAM user only the inline policy from the @rishicds/namewire-provider-aws README, scoped to your hosted zone.',
  create: (creds) => {
    if (!creds.accessKeyId || !creds.secretAccessKey)
      throw new NamewireError('NOT_CONFIGURED', 'No AWS access key ID and secret access key.')
    return createRoute53Provider({
      accessKeyId: creds.accessKeyId,
      secretAccessKey: creds.secretAccessKey,
      ...(creds.sessionToken && { sessionToken: creds.sessionToken }),
    })
  },
})

export default aws
