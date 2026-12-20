import {
  type Change,
  createHttpClient,
  type DnsRecord,
  defineProvider,
  fqdn,
  type HttpClient,
  isRecordType,
  type LiveRecord,
  NamewireError,
  normalizeRecord,
  type Provider,
  type RecordType,
} from '@rishicds/namewire-core'
import { z } from 'zod'
import { loadKey, serviceAccountToken } from './auth.ts'

export { loadKey, parseKey, SCOPE, serviceAccountToken, signJwt, TOKEN_URL } from './auth.ts'

const API = 'https://dns.googleapis.com/dns/v1'
const SERVICE = 'Google Cloud DNS'
const DEFAULT_TTL = 300
const POLL_LIMIT = 120

// https://cloud.google.com/dns/docs/reference/rest/v1/managedZones
const ManagedZone = z.looseObject({
  name: z.string(),
  dnsName: z.string(),
  nameServers: z.array(z.string()).default([]),
  visibility: z.string().optional(),
})
type ManagedZone = z.infer<typeof ManagedZone>
const ZoneList = z.looseObject({
  managedZones: z.array(ManagedZone).default([]),
  nextPageToken: z.string().optional(),
})

// https://cloud.google.com/dns/docs/reference/rest/v1/resourceRecordSets. A routing-policy rrset carries its
// values inside the policy (geo / wrr / primaryBackup's geo backup) instead of `rrdatas`.
const PolicyItems = z.looseObject({
  items: z.array(z.looseObject({ rrdatas: z.array(z.string()).optional() })).optional(),
})
const Rrset = z.looseObject({
  name: z.string(),
  type: z.string(),
  ttl: z.number().optional(),
  rrdatas: z.array(z.string()).optional(),
  routingPolicy: z
    .looseObject({
      geo: PolicyItems.optional(),
      wrr: PolicyItems.optional(),
      primaryBackup: z.looseObject({ backupGeoTargets: PolicyItems.optional() }).optional(),
    })
    .optional(),
})
export type Rrset = z.infer<typeof Rrset>
const RrsetList = z.looseObject({ rrsets: z.array(Rrset).default([]), nextPageToken: z.string().optional() })

// https://cloud.google.com/dns/docs/reference/rest/v1/changes: status is "pending" or "done".
const ChangeResult = z.looseObject({ id: z.string(), status: z.string() })

export interface GcpOptions {
  /** Service-account key: the JSON itself, or the path to the key file. Preferred. */
  key?: string
  /** A ready access token (`gcloud auth print-access-token`), used when there is no key. */
  accessToken?: string
  /** Defaults to `project_id` in the key. */
  project?: string
  fetch?: typeof fetch
  backoffMs?: number
  /** Wait between change-status checks. Tests set 0. */
  pollMs?: number
  now?: () => number
}

export function createGcpProvider(opts: GcpOptions): Provider {
  const pollMs = opts.pollMs ?? 1000
  let session: Promise<{ read: HttpClient; write: HttpClient }> | undefined
  // The key file is read and the project resolved on first use, so creating the provider never throws.
  const connect = () => {
    session ??= open().catch((e) => {
      session = undefined
      throw e
    })
    return session
  }

  async function open() {
    let project = opts.project
    let token: () => Promise<string>
    if (opts.key) {
      const key = await loadKey(opts.key)
      project ||= key.project_id
      token = serviceAccountToken(key, { fetch: opts.fetch, now: opts.now })
    } else if (opts.accessToken) {
      const t = opts.accessToken
      token = async () => t
    } else {
      throw new NamewireError('NOT_CONFIGURED', 'No Google Cloud key or access token.')
    }
    if (!project)
      throw new NamewireError('NOT_CONFIGURED', 'No Google Cloud project ID.', {
        fix: 'Set GOOGLE_CLOUD_PROJECT, or run `namewire login gcp` and enter the project ID.',
      })
    const p = project
    const base = {
      service: SERVICE,
      baseUrl: `${API}/projects/${encodeURIComponent(p)}`,
      mapError: (status: number, body: unknown) => gcpError(status, body, p),
      fetch: opts.fetch,
      backoffMs: opts.backoffMs,
    }
    const authed =
      (client: HttpClient): HttpClient =>
      async (path, schema, o = {}) =>
        client(path, schema, { ...o, headers: { ...o.headers, authorization: `Bearer ${await token()}` } })
    // A retried change could apply twice, then fail its own deletions; writes are sent once.
    return { read: authed(createHttpClient(base)), write: authed(createHttpClient({ ...base, retries: 0 })) }
  }

  async function pages<T>(fetchPage: (pageToken?: string) => Promise<{ items: T[]; next?: string }>) {
    const out: T[] = []
    let token: string | undefined
    do {
      const page = await fetchPage(token)
      out.push(...page.items)
      token = page.next
    } while (token)
    return out
  }

  async function zones(dnsName?: string) {
    const { read } = await connect()
    return pages(async (pageToken) => {
      const res = await read('managedZones', ZoneList, { query: { dnsName, pageToken } })
      return { items: res.managedZones, next: res.nextPageToken }
    })
  }

  async function rrsets(zone: ManagedZone, filter: { name?: string; type?: string } = {}) {
    const { read } = await connect()
    return pages(async (pageToken) => {
      const res = await read(`managedZones/${encodeURIComponent(zone.name)}/rrsets`, RrsetList, {
        query: { ...filter, pageToken },
      })
      return { items: res.rrsets, next: res.nextPageToken }
    })
  }

  const cache = new Map<string, ManagedZone>()
  async function zoneFor(name: string): Promise<ManagedZone> {
    const cached = cache.get(name)
    if (cached) return cached
    const same = (await zones(`${name}.`)).filter((z) => fqdn(z.dnsName, z.dnsName) === name)
    const found = same.filter(isPublic)
    if (found.length > 1)
      throw new NamewireError(
        'CONFLICT',
        `This project has ${found.length} public Cloud DNS zones for ${name}: ${found.map((z) => z.name).join(', ')}.`,
        {
          fix: 'Only the zone whose nameservers the registrar lists is live. Delete the other one, or move it to another project, then run the command again.',
        },
      )
    const [zone] = found
    if (!zone)
      throw new NamewireError(
        'ZONE_NOT_FOUND',
        `This Google Cloud project has no public Cloud DNS zone for ${name}.`,
        {
          ...(same.length > 0 && {
            fix: `${name} is only a private zone, which the internet can't see. Create a public zone for it in Cloud DNS.`,
          }),
        },
      )
    cache.set(name, zone)
    return zone
  }

  async function current(zone: ManagedZone, key: string) {
    const [name, type] = key.split('|') as [string, string]
    return (await rrsets(zone, { name: `${name}.`, type })).find((r) => rrsetKey(r) === key)
  }

  return {
    id: 'gcp',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: false,
      apexFlattening: false,
      // Cloud DNS has an ALIAS type, but it is Preview, public-zone only and incompatible with DNSSEC.
      alias: false,
      minTtl: 1,
    },

    async listDomains() {
      const names = (await zones()).filter(isPublic).map((z) => fqdn(z.dnsName, z.dnsName))
      return [...new Set(names)].map((name) => ({ name }))
    },

    async listRecords(zone) {
      return (await rrsets(await zoneFor(zone))).flatMap((r) => fromGcp(r, zone))
    },

    async applyChanges(zone, changes) {
      if (changes.length === 0) return
      const managed = await zoneFor(zone)
      const live = new Map<string, Rrset>()
      for (const key of touchedKeys(changes)) {
        const r = await current(managed, key)
        if (r) live.set(key, r)
      }
      const { additions, deletions, expected } = toRrsetChange(zone, changes, live)
      if (additions.length === 0 && deletions.length === 0) return

      const { read, write } = await connect()
      const path = `managedZones/${encodeURIComponent(managed.name)}/changes`
      let change = await write(path, ChangeResult, { method: 'POST', body: { additions, deletions } })
      for (let i = 0; change.status !== 'done'; i++) {
        if (i >= POLL_LIMIT)
          throw new NamewireError('PROVIDER_ERROR', `Cloud DNS is still applying change ${change.id}.`, {
            fix: 'It will finish on its own. Run `namewire status` in a few minutes to see the result.',
          })
        await sleep(pollMs)
        change = await read(`${path}/${encodeURIComponent(change.id)}`, ChangeResult)
      }

      // Read back every rrset the change touched and compare with what was meant to be written.
      for (const [key, want] of expected) {
        const got = await current(managed, key)
        if (valueKeys(got, zone) !== valueKeys(want, zone))
          throw new NamewireError(
            'PROVIDER_ERROR',
            `Cloud DNS accepted the change, but ${key.replace('|', ' ')} reads back differently.`,
            {
              fix: 'Someone may have edited the zone at the same time. Run `namewire status`, then make a new plan.',
              details: { expected: want?.rrdatas, actual: got?.rrdatas },
            },
          )
      }
    },

    getNameservers: async (zone) => (await zoneFor(zone)).nameServers.map((ns) => fqdn(ns, ns)),
  }
}

const isPublic = (z: ManagedZone) => (z.visibility ?? 'public') === 'public'
const rrsetKey = (r: { name: string; type: string }) => `${fqdn(r.name, r.name)}|${r.type.toUpperCase()}`
const recordRrsetKey = (r: DnsRecord) => `${r.name}|${r.type}`

function touchedKeys(changes: readonly Change[]) {
  const keys = new Set<string>()
  for (const c of changes) {
    if (c.action === 'update') keys.add(recordRrsetKey(c.from)).add(recordRrsetKey(c.to))
    else keys.add(recordRrsetKey(c.record))
  }
  return keys
}

/** One rrset value → one namewire record. MX and SRV lead with the priority. */
function fromRrdata(name: string, type: RecordType, raw: string, zone: string, ttl?: number): LiveRecord {
  let content = raw
  let priority: number | undefined
  if (type === 'MX' || type === 'SRV') {
    const m = /^(\d+)\s+(.*)$/.exec(raw.trim())
    if (m) {
      priority = Number(m[1])
      content = m[2] as string
    }
  }
  const record = normalizeRecord(
    { name, type, content, ...(ttl !== undefined && { ttl }), ...(priority !== undefined && { priority }) },
    zone,
  )
  return { ...record, id: `${record.name}|${type}|${raw}` }
}

/** Every value of an rrset as records. Values inside a routing policy are listed too, for reading only. */
export function fromGcp(r: Rrset, zone: string): LiveRecord[] {
  if (!isRecordType(r.type)) return []
  const type = r.type.toUpperCase() as RecordType
  const policy = r.routingPolicy
  // ponytail: health-checked primary targets (load balancers, external endpoints) aren't listed; add if anyone needs them.
  const values = policy
    ? [
        ...(policy.geo?.items ?? []),
        ...(policy.wrr?.items ?? []),
        ...(policy.primaryBackup?.backupGeoTargets?.items ?? []),
      ].flatMap((i) => i.rrdatas ?? [])
    : (r.rrdatas ?? [])
  return [...new Set(values)].map((v) => fromRrdata(r.name, type, v, zone, r.ttl))
}

const host = (s: string) => `${s.trim().replace(/\.$/, '')}.`

/** A namewire record as one rrset value, in zone-file form with fully qualified hostnames. */
export function toRrdata(r: DnsRecord): string {
  switch (r.type) {
    case 'CNAME':
    case 'NS':
    case 'ALIAS':
      return host(r.content)
    case 'MX':
      return `${r.priority ?? 0} ${host(r.content)}`
    case 'SRV': {
      const [weight, port, target, extra] = r.content.trim().split(/\s+/)
      if (!target || extra)
        throw new NamewireError('VALIDATION', `SRV content must be "weight port target", got "${r.content}".`)
      return `${r.priority ?? 0} ${weight} ${port} ${host(target)}`
    }
    case 'TXT':
      return quoteTxt(r.content)
    default:
      return r.content.trim()
  }
}

/** TXT values are quoted character-strings of at most 255 characters each. */
const quoteTxt = (value: string) =>
  (value.match(/[\s\S]{1,255}/g) ?? [''])
    .map((s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`)
    .join(' ')

/** What makes one value distinct inside its rrset: content, plus the priority for MX and SRV. */
const valueKey = (r: DnsRecord, zone: string) => {
  const n = normalizeRecord(r, zone)
  return n.type === 'MX' || n.type === 'SRV' ? `${n.priority ?? 0} ${n.content}` : n.content
}

const valueKeys = (r: Rrset | undefined, zone: string) =>
  r
    ? fromGcp(r, zone)
        .map((x) => valueKey(x, zone))
        .sort()
        .join('\n')
    : ''

/**
 * Turn per-record changes into one atomic Cloud DNS change. Each touched rrset is deleted exactly as it
 * lives now and added back with its new values; values the plan didn't name are written back byte-for-byte.
 * Rrsets the plan didn't touch never appear. `live` holds the current rrsets, keyed `name|TYPE`.
 */
export function toRrsetChange(zone: string, changes: readonly Change[], live: ReadonlyMap<string, Rrset>) {
  const edits = new Map<string, { name: string; type: RecordType; remove: DnsRecord[]; add: DnsRecord[] }>()
  const edit = (r: DnsRecord) => {
    const key = recordRrsetKey(r)
    const e = edits.get(key) ?? { name: r.name, type: r.type, remove: [], add: [] }
    edits.set(key, e)
    return e
  }
  for (const c of changes) {
    if (c.action === 'delete') edit(c.record).remove.push(c.record)
    if (c.action === 'update') {
      edit(c.from).remove.push(c.from)
      edit(c.to).add.push(c.to)
    }
    if (c.action === 'create') edit(c.record).add.push(c.record)
  }

  const additions: Rrset[] = []
  const deletions: Rrset[] = []
  /** What each touched rrset should read back as afterwards; undefined means gone. */
  const expected = new Map<string, Rrset | undefined>()

  for (const [key, e] of edits) {
    const now = live.get(key)
    if (now?.routingPolicy)
      throw new NamewireError(
        'VALIDATION',
        `${e.name} ${e.type} uses a Cloud DNS routing policy, which namewire never edits.`,
        {
          fix: 'Change it in the Google Cloud console, or remove its routing policy and make a new plan.',
        },
      )
    let values = (now?.rrdatas ?? []).map((raw) => ({
      raw,
      key: valueKey(fromRrdata(e.name, e.type, raw, zone), zone),
    }))
    for (const r of e.remove) {
      const k = valueKey(r, zone)
      if (!values.some((v) => v.key === k))
        throw new NamewireError('STALE_PLAN', `${r.name} ${r.type} ${r.content} is no longer in Cloud DNS.`)
      values = values.filter((v) => v.key !== k)
    }
    const siblings = values.length > 0
    for (const r of e.add) {
      const k = valueKey(r, zone)
      if (!values.some((v) => v.key === k)) values.push({ raw: toRrdata(r), key: k })
    }
    // One TTL per rrset: values that stay keep theirs; otherwise the plan's TTL applies.
    const ttl = (siblings && now?.ttl) || e.add.findLast((r) => r.ttl)?.ttl || now?.ttl || DEFAULT_TTL
    const next: Rrset | undefined = values.length
      ? { name: `${e.name}.`, type: e.type, ttl, rrdatas: values.map((v) => v.raw) }
      : undefined
    if (now && next && now.ttl === next.ttl && valueKeys(now, zone) === valueKeys(next, zone)) continue
    if (now) deletions.push(now)
    if (next) additions.push(next)
    expected.set(key, next)
  }
  return { additions, deletions, expected }
}

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve())

/** Google API errors: `{ error: { code, message, status, errors: [{ reason }], details: [{ reason }] } }`. */
export function gcpError(status: number, body: unknown, project = 'your project'): NamewireError | undefined {
  const e = (
    body as { error?: { message?: string; status?: string; errors?: unknown[]; details?: unknown[] } }
  )?.error
  const reasons = new Set(
    [...(e?.errors ?? []), ...(e?.details ?? [])].map((x) => (x as { reason?: string } | null)?.reason),
  )
  const said = e?.message ?? `HTTP ${status}`
  const err = (code: ConstructorParameters<typeof NamewireError>[0], fix?: string) =>
    new NamewireError(code, `${SERVICE} said: ${said}`, { details: body, ...(fix && { fix }) })

  if (
    reasons.has('accessNotConfigured') ||
    reasons.has('SERVICE_DISABLED') ||
    /has not been used in project|is disabled/i.test(said)
  )
    return err(
      'API_ACCESS_DISABLED',
      `Turn on the Cloud DNS API for project ${project}: open https://console.cloud.google.com/apis/library/dns.googleapis.com?project=${encodeURIComponent(project)} and click Enable, or run \`gcloud services enable dns.googleapis.com --project ${project}\`. Wait a few minutes, then run the command again.`,
    )
  if (reasons.has('inactiveBillingState'))
    return err(
      'API_ACCESS_DISABLED',
      `Billing is off for project ${project}. Turn it on in the Google Cloud console under Billing.`,
    )
  if (
    status === 429 ||
    e?.status === 'RESOURCE_EXHAUSTED' ||
    ['rateLimitExceeded', 'userRateLimitExceeded', 'quotaExceeded'].some((r) => reasons.has(r))
  )
    return err('RATE_LIMITED')
  if (status === 401)
    return err(
      'AUTH_FAILED',
      'Google rejected the credentials. An access token lasts one hour: run `gcloud auth print-access-token` again, or use a service-account key with `namewire login gcp`.',
    )
  if (status === 403)
    return err(
      'AUTH_FAILED',
      `The service account can't manage DNS in project ${project}. In IAM & Admin → IAM, grant it DNS Editor (roles/dns.editor) or DNS Administrator (roles/dns.admin), then run the command again.`,
    )
  if (status === 404)
    return err(
      'ZONE_NOT_FOUND',
      `Check the project ID (${project}) and that the zone still exists in Cloud DNS.`,
    )
  if (status === 412 || reasons.has('preconditionFailed')) return err('STALE_PLAN')
  if (status === 409 || reasons.has('alreadyExists')) return err('CONFLICT')
  if (status === 400) return err('VALIDATION')
  return undefined
}

export const gcp = defineProvider({
  id: 'gcp',
  name: 'Google Cloud DNS',
  tokenUrl: 'https://console.cloud.google.com/iam-admin/serviceaccounts',
  docsUrl: 'https://cloud.google.com/dns/docs/reference/rest/v1',
  scopes: ['DNS Editor (roles/dns.editor) on the project that holds the zone'],
  credentials: [
    {
      key: 'key',
      label: 'Service-account key: path to the JSON key file, or the JSON itself',
      secret: true,
      env: 'GOOGLE_APPLICATION_CREDENTIALS',
    },
    {
      key: 'project',
      label: 'Project ID (blank: the one in the key)',
      optional: true,
      env: 'GOOGLE_CLOUD_PROJECT',
    },
    {
      key: 'accessToken',
      label: 'Access token, only if you have no key (gcloud auth print-access-token)',
      secret: true,
      optional: true,
      env: 'GOOGLE_OAUTH_ACCESS_TOKEN',
    },
  ],
  setupHint:
    'Turn on the Cloud DNS API first: `gcloud services enable dns.googleapis.com`. Records only take effect while the registrar uses the zone’s nameservers.',
  create: (creds) => {
    if (!creds.key && !creds.accessToken)
      throw new NamewireError(
        'NOT_CONFIGURED',
        'Google Cloud DNS needs a service-account key or an access token.',
      )
    return createGcpProvider({ key: creds.key, accessToken: creds.accessToken, project: creds.project })
  },
})

export default gcp
