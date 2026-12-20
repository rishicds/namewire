import {
  type Change,
  createHttpClient,
  type DnsRecord,
  defineProvider,
  fqdn,
  type LiveRecord,
  NamewireError,
  normalizeRecord,
  type Provider,
  type RecordType,
  recordKey,
  relativeName,
} from '@rishicds/namewire-core'
import { z } from 'zod'

/** Latest stable Azure DNS api-version (2023-07-01-preview is preview only). */
export const API_VERSION = '2018-05-01'
const ARM = 'https://management.azure.com'
const LOGIN = 'https://login.microsoftonline.com'
/** Refresh a cached token this long before Azure says it expires. */
const TOKEN_SKEW_MS = 60_000

const ROLE_FIX =
  'The service principal is missing the "DNS Zone Contributor" role. Assign it on the DNS zone or its ' +
  'resource group: az role assignment create --assignee <client-id> --role "DNS Zone Contributor" ' +
  '--scope /subscriptions/<subscription-id>/resourceGroups/<resource-group>/providers/Microsoft.Network/dnszones/<zone>. ' +
  'Role assignments can take a few minutes to apply.'

const STALE_FIX =
  'Someone changed this record set in Azure while namewire was writing, so namewire stopped instead of ' +
  'overwriting it. Make a new plan and review it again.'

const TokenResponse = z.looseObject({ access_token: z.string(), expires_in: z.coerce.number() })

const Zone = z.looseObject({
  id: z.string(),
  name: z.string(),
  properties: z.looseObject({ nameServers: z.array(z.string()).default([]) }).default({ nameServers: [] }),
})
type Zone = z.infer<typeof Zone>

const RecordSet = z.looseObject({
  id: z.string().optional(),
  etag: z.string().optional(),
  name: z.string(),
  type: z.string(),
  properties: z
    .looseObject({
      TTL: z.number().optional(),
      metadata: z.record(z.string(), z.string()).nullish(),
      targetResource: z.looseObject({ id: z.string().nullish() }).nullish(),
      ARecords: z.array(z.looseObject({ ipv4Address: z.string() })).nullish(),
      AAAARecords: z.array(z.looseObject({ ipv6Address: z.string() })).nullish(),
      CNAMERecord: z.looseObject({ cname: z.string() }).nullish(),
      MXRecords: z.array(z.looseObject({ preference: z.number(), exchange: z.string() })).nullish(),
      NSRecords: z.array(z.looseObject({ nsdname: z.string() })).nullish(),
      TXTRecords: z.array(z.looseObject({ value: z.array(z.string()) })).nullish(),
      SRVRecords: z
        .array(
          z.looseObject({ priority: z.number(), weight: z.number(), port: z.number(), target: z.string() }),
        )
        .nullish(),
      caaRecords: z.array(z.looseObject({ flags: z.number(), tag: z.string(), value: z.string() })).nullish(),
    })
    .default({}),
})
export type AzureRecordSet = z.infer<typeof RecordSet>

const page = <T extends z.ZodType>(item: T) =>
  z.looseObject({ value: z.array(item).default([]), nextLink: z.string().nullish() })

/** Record types namewire can write to Azure DNS. ALIAS has no generic Azure equivalent. */
const WRITABLE: ReadonlySet<RecordType> = new Set(['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'CAA', 'NS', 'SRV'])

export interface AzureOptions {
  subscriptionId: string
  tenantId?: string
  clientId?: string
  clientSecret?: string
  /** A ready ARM token (`az account get-access-token`). Used instead of the client secret when set. */
  accessToken?: string
  /** Picks the zone when two resource groups hold zones with the same name. */
  resourceGroup?: string
  fetch?: typeof fetch
  backoffMs?: number
  now?: () => number
}

export function createAzureProvider(opts: AzureOptions): Provider {
  const doFetch = opts.fetch ?? globalThis.fetch
  const now = opts.now ?? Date.now
  const http = createHttpClient({
    service: 'Azure DNS',
    baseUrl: ARM,
    mapError: (status, body) => azureError(status, body, !!opts.accessToken),
    fetch: opts.fetch,
    backoffMs: opts.backoffMs,
  })

  let cached: { token: string; expiresAt: number } | undefined
  async function token(): Promise<string> {
    if (opts.accessToken) return opts.accessToken
    if (cached && cached.expiresAt - TOKEN_SKEW_MS > now()) return cached.token
    const { tenantId, clientId, clientSecret } = opts
    if (!tenantId || !clientId || !clientSecret)
      throw new NamewireError('NOT_CONFIGURED', 'Azure DNS needs a tenant ID, client ID and client secret.')
    let res: Response
    try {
      res = await doFetch(`${LOGIN}/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
          scope: `${ARM}/.default`,
        }).toString(),
      })
    } catch (cause) {
      throw new NamewireError('NETWORK', 'Could not reach Microsoft sign-in.', { cause })
    }
    const body: unknown = await res.json().catch(() => undefined)
    if (!res.ok) throw tokenError(res.status, body)
    const parsed = TokenResponse.safeParse(body)
    if (!parsed.success)
      throw new NamewireError(
        'PROVIDER_ERROR',
        "Microsoft sign-in returned a token namewire doesn't understand.",
      )
    cached = { token: parsed.data.access_token, expiresAt: now() + parsed.data.expires_in * 1000 }
    return cached.token
  }

  const arm = async <S extends z.ZodType>(
    path: string,
    schema: S,
    o: Parameters<typeof http>[2] = {},
  ): Promise<z.infer<S>> =>
    http(path, schema, {
      ...o,
      query: { 'api-version': API_VERSION, ...o.query },
      headers: { authorization: `Bearer ${await token()}`, ...o.headers },
    })

  async function all<T extends z.ZodType>(path: string, item: T): Promise<z.infer<T>[]> {
    const out: z.infer<T>[] = []
    for (let next: string | null | undefined = path; next; ) {
      const res: { value: z.infer<T>[]; nextLink?: string | null } = await arm(next, page(item))
      out.push(...res.value)
      next = res.nextLink
    }
    return out
  }

  const listZones = () =>
    all(`subscriptions/${opts.subscriptionId}/providers/Microsoft.Network/dnszones`, Zone)

  const zones = new Map<string, Zone>()
  async function zoneFor(name: string): Promise<Zone> {
    const key = name.toLowerCase()
    const hit = zones.get(key)
    if (hit) return hit
    let found = (await listZones()).filter((z) => z.name.toLowerCase() === key)
    if (opts.resourceGroup)
      found = found.filter((z) => resourceGroupOf(z.id).toLowerCase() === opts.resourceGroup?.toLowerCase())
    if (found.length === 0)
      throw new NamewireError(
        'ZONE_NOT_FOUND',
        `Azure DNS has no zone ${name} in subscription ${opts.subscriptionId}.`,
        {
          fix: 'Check AZURE_SUBSCRIPTION_ID is the subscription that holds the zone, and that the service principal has "DNS Zone Contributor" on it.',
        },
      )
    if (found.length > 1)
      throw new NamewireError(
        'CONFLICT',
        `Azure DNS has ${found.length} zones named ${name} (resource groups: ${found.map((z) => resourceGroupOf(z.id)).join(', ')}).`,
        {
          fix: 'Set AZURE_RESOURCE_GROUP to the resource group whose nameservers your registrar uses, then run the command again.',
        },
      )
    const zone = found[0] as Zone
    zones.set(key, zone)
    return zone
  }

  const zonePath = (z: Zone) =>
    `subscriptions/${opts.subscriptionId}/resourceGroups/${resourceGroupOf(z.id)}/providers/Microsoft.Network/dnsZones/${z.name}`
  const setPath = (z: Zone, type: string, rel: string) => `${zonePath(z)}/${type}/${encodeURIComponent(rel)}`

  async function getSet(z: Zone, type: string, rel: string): Promise<AzureRecordSet | undefined> {
    try {
      return await arm(setPath(z, type, rel), RecordSet)
    } catch (e) {
      // A missing record set is a 404; mapped to ZONE_NOT_FOUND like any other missing resource.
      if (e instanceof NamewireError && e.code === 'ZONE_NOT_FOUND') return undefined
      throw e
    }
  }

  /** Read every set the changes touch, refuse alias sets, and merge. Read-only. */
  async function prepare(zone: string, changes: readonly Change[]) {
    const z = await zoneFor(zone)
    const groups = groupChanges(zone, changes)
    const prepared: PreparedSet[] = []
    for (const g of groups) {
      const current = await getSet(z, g.type, g.rel)
      if (current && isAlias(current)) throw aliasError(fqdn(g.rel, zone), current)
      prepared.push(mergeSet(zone, g, current))
    }
    return { z, prepared }
  }

  return {
    id: 'azure',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: false,
      apexFlattening: false,
      // Azure's apex alias only targets Azure resources, not a hostname like cname.vercel-dns.com.
      alias: false,
      minTtl: 1,
    },

    async listDomains() {
      const names = new Set((await listZones()).map((z) => z.name.toLowerCase()))
      return [...names].map((name) => ({ name }))
    },

    async listRecords(zone) {
      const z = await zoneFor(zone)
      const sets = await all(`${zonePath(z)}/all`, RecordSet)
      return sets.flatMap((s) => fromAzure(s, zone))
    },

    // Read-only: catches alias sets and stale values while planning, before the user says yes.
    async validateChanges(zone, changes) {
      await prepare(zone, changes)
    },

    async applyChanges(zone, changes) {
      const { z, prepared } = await prepare(zone, changes)
      for (const p of prepared) {
        if (!p.changed) continue
        const path = setPath(z, p.type, p.rel)
        if (p.body === undefined) {
          if (p.etag) await arm(path, z0, { method: 'DELETE', headers: { 'if-match': p.etag } })
        } else {
          await arm(path, z0, {
            method: 'PUT',
            body: p.body,
            // Existing set: only if nobody changed it since we read it. New set: only if still absent.
            headers: p.etag ? { 'if-match': p.etag } : { 'if-none-match': '*' },
          })
        }
      }
      // Re-read and compare: every set we wrote must now hold exactly what we merged.
      for (const p of prepared) {
        if (!p.changed) continue
        const after = await getSet(z, p.type, p.rel)
        const got = (after ? fromAzure(after, zone) : []).map(recordKey).sort()
        const want = p.values.map(recordKey).sort()
        if (got.join('\n') !== want.join('\n'))
          throw new NamewireError(
            'PROVIDER_ERROR',
            `Azure DNS does not show the expected records at ${fqdn(p.rel, zone)} (${p.type}) after writing.`,
            {
              fix: 'Run `namewire status` to see what is live, then make a new plan.',
              details: { expected: want, actual: got },
            },
          )
      }
    },

    getNameservers: async (zone) =>
      (await zoneFor(zone)).properties.nameServers.map((n) => n.replace(/\.$/, '')),
  }
}

const z0 = z.unknown()

const resourceGroupOf = (id: string) => /\/resourceGroups\/([^/]+)/i.exec(id)?.[1] ?? ''
const typeOf = (s: AzureRecordSet) => s.type.split('/').pop()?.toUpperCase() ?? ''
const isAlias = (s: AzureRecordSet) => !!s.properties.targetResource?.id

function aliasError(name: string, s: AzureRecordSet) {
  return new NamewireError(
    'CONFLICT',
    `${name} (${typeOf(s)}) is an Azure alias record set that follows ${s.properties.targetResource?.id}. namewire never changes alias record sets.`,
    {
      fix: 'Remove the alias in the Azure portal (DNS zone → record set → Alias record set: No) and make a new plan, or connect a different name.',
    },
  )
}

/** One Azure record set becomes one LiveRecord per value. Alias sets show as ALIAS, so plans can see them. */
export function fromAzure(s: AzureRecordSet, zone: string): LiveRecord[] {
  const type = typeOf(s)
  const name = fqdn(s.name, zone)
  const id = `${type}/${s.name}`
  const ttl = s.properties.TTL
  const p = s.properties
  const rec = (t: RecordType, content: string, priority?: number): LiveRecord =>
    normalizeRecord(
      {
        id,
        name,
        type: t,
        content,
        ...(ttl !== undefined && { ttl }),
        ...(priority !== undefined && { priority }),
      },
      zone,
    )
  if (isAlias(s)) return [rec('ALIAS', p.targetResource?.id ?? '')]
  switch (type) {
    case 'A':
      return (p.ARecords ?? []).map((r) => rec('A', r.ipv4Address))
    case 'AAAA':
      return (p.AAAARecords ?? []).map((r) => rec('AAAA', r.ipv6Address))
    case 'CNAME':
      return p.CNAMERecord ? [rec('CNAME', p.CNAMERecord.cname)] : []
    case 'MX':
      return (p.MXRecords ?? []).map((r) => rec('MX', r.exchange, r.preference))
    case 'NS':
      return (p.NSRecords ?? []).map((r) => rec('NS', r.nsdname))
    case 'TXT':
      return (p.TXTRecords ?? []).map((r) => rec('TXT', r.value.join('')))
    case 'SRV':
      return (p.SRVRecords ?? []).map((r) => rec('SRV', `${r.weight} ${r.port} ${r.target}`, r.priority))
    case 'CAA':
      return (p.caaRecords ?? []).map((r) => rec('CAA', `${r.flags} ${r.tag} "${r.value}"`))
    default:
      return [] // SOA, PTR and newer types are left alone.
  }
}

/** The typed array (or CNAME object) for one record set's values. */
export function toAzureProperties(type: RecordType, values: readonly DnsRecord[]): Record<string, unknown> {
  switch (type) {
    case 'A':
      return { ARecords: values.map((r) => ({ ipv4Address: r.content })) }
    case 'AAAA':
      return { AAAARecords: values.map((r) => ({ ipv6Address: r.content })) }
    case 'CNAME':
      return { CNAMERecord: { cname: values[0]?.content } }
    case 'MX':
      return { MXRecords: values.map((r) => ({ preference: r.priority ?? 0, exchange: r.content })) }
    case 'NS':
      return { NSRecords: values.map((r) => ({ nsdname: r.content })) }
    case 'TXT':
      // The REST API takes each ≤255-character string separately.
      return { TXTRecords: values.map((r) => ({ value: r.content.match(/[\s\S]{1,255}/g) ?? [''] })) }
    case 'SRV':
      return {
        SRVRecords: values.map((r) => {
          const [weight, port, target] = r.content.trim().split(/\s+/)
          if (!target)
            throw new NamewireError(
              'VALIDATION',
              `SRV content must be "weight port target", got "${r.content}".`,
            )
          return { priority: r.priority ?? 0, weight: Number(weight), port: Number(port), target }
        }),
      }
    case 'CAA':
      return {
        caaRecords: values.map((r) => {
          const m = /^(\d+)\s+(\S+)\s+"?(.*?)"?$/.exec(r.content.trim())
          if (!m)
            throw new NamewireError(
              'VALIDATION',
              `CAA content must be 'flags tag "value"', got "${r.content}".`,
            )
          return { flags: Number(m[1]), tag: m[2], value: m[3] }
        }),
      }
    default:
      throw new NamewireError('VALIDATION', `Azure DNS can't write ${type} records.`)
  }
}

interface SetGroup {
  rel: string
  type: RecordType
  ops: ({ op: 'remove'; record: DnsRecord } | { op: 'add'; record: DnsRecord })[]
}

export interface PreparedSet {
  rel: string
  type: RecordType
  etag?: string
  changed: boolean
  values: DnsRecord[]
  /** PUT body, or undefined when the set should be deleted. */
  body?: { properties: Record<string, unknown> }
}

/** Split changes into per-record-set groups, in the order their first change appears. */
export function groupChanges(zone: string, changes: readonly Change[]): SetGroup[] {
  const groups = new Map<string, SetGroup>()
  const push = (op: 'remove' | 'add', record: DnsRecord) => {
    if (!WRITABLE.has(record.type))
      throw new NamewireError(
        record.type === 'ALIAS' ? 'CONFLICT' : 'VALIDATION',
        `Azure DNS can't write ${record.type} records (${record.name}).`,
        record.type === 'ALIAS'
          ? {
              fix: 'Azure alias record sets only point at Azure resources, so namewire leaves them alone. Change it in the Azure portal, or connect a subdomain such as www instead.',
            }
          : {},
      )
    const rel = relativeName(record.name, zone)
    const key = `${record.type}/${rel}`
    const g = groups.get(key) ?? { rel, type: record.type, ops: [] }
    g.ops.push({ op, record })
    groups.set(key, g)
  }
  for (const c of changes) {
    if (c.action === 'delete') push('remove', c.record)
    if (c.action === 'update') {
      push('remove', c.from)
      push('add', c.to)
    }
    if (c.action === 'create') push('add', c.record)
  }
  return [...groups.values()]
}

/** Apply one group's ops to the live set, keeping every sibling value the plan didn't name. */
export function mergeSet(zone: string, g: SetGroup, current: AzureRecordSet | undefined): PreparedSet {
  let values: DnsRecord[] = current ? fromAzure(current, zone).map(({ id: _id, ...r }) => r) : []
  let ttl: number | undefined
  const added = new Set<string>()
  for (const { op, record } of g.ops) {
    const r = normalizeRecord(record, zone)
    const key = recordKey(r)
    if (op === 'remove') {
      if (!values.some((v) => recordKey(v) === key))
        throw new NamewireError('STALE_PLAN', `${r.name} ${r.type} ${r.content} is no longer in Azure DNS.`)
      values = values.filter((v) => recordKey(v) !== key)
    } else {
      values = [...values.filter((v) => recordKey(v) !== key), r]
      added.add(key)
      if (r.ttl !== undefined) ttl = r.ttl
    }
  }
  // TTL belongs to the whole set in Azure: only change it when no value the plan didn't name remains.
  if (ttl === undefined || !values.every((v) => added.has(recordKey(v)))) ttl = current?.properties.TTL
  if (g.type === 'CNAME' && values.length > 1)
    throw new NamewireError('VALIDATION', `${fqdn(g.rel, zone)} can only have one CNAME.`)
  const before = (current ? fromAzure(current, zone) : []).map(recordKey).sort().join('\n')
  const changed = before !== values.map(recordKey).sort().join('\n') || ttl !== current?.properties.TTL
  const base = { rel: g.rel, type: g.type, ...(current?.etag && { etag: current.etag }), changed, values }
  if (values.length === 0) return base
  return {
    ...base,
    body: {
      properties: {
        TTL: ttl ?? 3600,
        ...(current?.properties.metadata && { metadata: current.properties.metadata }),
        ...toAzureProperties(g.type, values),
      },
    },
  }
}

/** Errors from login.microsoftonline.com (AADSTS codes). */
export function tokenError(status: number, body: unknown): NamewireError {
  const b = (body ?? {}) as { error?: string; error_description?: string; error_codes?: number[] }
  const said = b.error_description?.split('\r\n')[0] ?? b.error ?? `HTTP ${status}`
  const codes = new Set(b.error_codes ?? [])
  const has = (c: number) => codes.has(c) || said.includes(`AADSTS${c}:`)
  const err = (fix?: string) =>
    new NamewireError('AUTH_FAILED', `Microsoft sign-in said: ${said}`, {
      details: body,
      ...(fix && { fix }),
    })
  if (has(7000222))
    return err(
      'The client secret has expired. Create a new one with `az ad sp credential reset --id <client-id>`, then run `namewire login azure`.',
    )
  if (has(7000215))
    return err(
      'The client secret is wrong. Use the secret value (the "password" from az, not the secret ID), then run `namewire login azure`.',
    )
  if (has(90002) || has(900023))
    return err('That tenant does not exist. Check AZURE_TENANT_ID (the "tenant" value from az).')
  if (has(700016))
    return err(
      'No app with this client ID exists in this tenant. Check AZURE_CLIENT_ID (the "appId" from az) and AZURE_TENANT_ID.',
    )
  if (status === 429) return new NamewireError('RATE_LIMITED', `Microsoft sign-in said: ${said}`)
  return err()
}

/** Errors from Azure Resource Manager: `{ error: { code, message } }`. */
export function azureError(status: number, body: unknown, rawToken = false): NamewireError {
  const e = (body as { error?: { code?: string; message?: string } } | undefined)?.error ?? {}
  const code = e.code ?? ''
  const message = `Azure DNS said: ${e.message || code || `HTTP ${status}`}`
  const err = (c: ConstructorParameters<typeof NamewireError>[0], fix?: string) =>
    new NamewireError(c, message, { details: body, ...(fix && { fix }) })

  if (status === 412 || code === 'PreconditionFailed') return err('STALE_PLAN', STALE_FIX)
  if (code === 'AuthorizationFailed' || code === 'LinkedAuthorizationFailed')
    return err('AUTH_FAILED', ROLE_FIX)
  if (status === 401 || /^(InvalidAuthenticationToken|ExpiredAuthenticationToken)/.test(code))
    return err(
      'AUTH_FAILED',
      rawToken
        ? 'The access token was rejected or has expired. Run `az account get-access-token` again, or use a service principal.'
        : undefined,
    )
  if (status === 403) return err('AUTH_FAILED', ROLE_FIX)
  if (status === 429) return err('RATE_LIMITED')
  if (code === 'SubscriptionNotFound' || code === 'InvalidSubscriptionId')
    return err(
      'ZONE_NOT_FOUND',
      'Azure does not know this subscription. Check AZURE_SUBSCRIPTION_ID (`az account show --query id`).',
    )
  if (status === 404) return err('ZONE_NOT_FOUND')
  if (status === 409) return err('CONFLICT')
  if (status === 400) return err('VALIDATION')
  return err('PROVIDER_ERROR')
}

export const azure = defineProvider({
  id: 'azure',
  name: 'Azure DNS',
  tokenUrl: 'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade',
  docsUrl: 'https://learn.microsoft.com/rest/api/dns/',
  scopes: ['Role: DNS Zone Contributor, scoped to the DNS zone or its resource group'],
  credentials: [
    { key: 'tenantId', label: 'Tenant ID', env: 'AZURE_TENANT_ID' },
    { key: 'clientId', label: 'Client (app) ID', env: 'AZURE_CLIENT_ID' },
    { key: 'clientSecret', label: 'Client secret', secret: true, env: 'AZURE_CLIENT_SECRET' },
    { key: 'subscriptionId', label: 'Subscription ID', env: 'AZURE_SUBSCRIPTION_ID' },
    { key: 'resourceGroup', label: 'Resource group', optional: true, env: 'AZURE_RESOURCE_GROUP' },
    { key: 'accessToken', label: 'Access token', secret: true, optional: true, env: 'AZURE_ACCESS_TOKEN' },
  ],
  setupHint:
    'Create a service principal with `az ad sp create-for-rbac --name namewire`, then give it "DNS Zone Contributor" on the zone.',
  create: (creds) => {
    if (!creds.subscriptionId) throw new NamewireError('NOT_CONFIGURED', 'Azure DNS needs a subscription ID.')
    if (!creds.accessToken && (!creds.tenantId || !creds.clientId || !creds.clientSecret))
      throw new NamewireError(
        'NOT_CONFIGURED',
        'Azure DNS needs a tenant ID, client ID and client secret (or an access token).',
      )
    return createAzureProvider({
      subscriptionId: creds.subscriptionId,
      tenantId: creds.tenantId,
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      accessToken: creds.accessToken,
      resourceGroup: creds.resourceGroup,
    })
  },
})

export default azure
