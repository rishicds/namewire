import {
  type Change,
  createHttpClient,
  type DnsRecord,
  defineProvider,
  extractMessage,
  isNamewireError,
  isRecordType,
  type LiveRecord,
  NamewireError,
  normalizeRecord,
  type Provider,
  type RecordType,
  relativeName,
} from '@rishicds/namewire-core'
import { z } from 'zod'

// Domains v3 (https://developer.godaddy.com/doc/endpoint/domains). v1's sso-key is deprecated for Domains
// and refused by v3, and v3 gives every record an ID, so one record changes without touching its siblings.
const BASE_URL = {
  production: 'https://api.godaddy.com/v3/domains',
  ote: 'https://api.ote-godaddy.com/v3/domains',
}

// GoDaddy accepts TTLs from 600 to 86400 seconds.
const clampTtl = (ttl = 3600) => Math.min(86400, Math.max(600, ttl))

const TOKEN_URL = 'https://developer.godaddy.com/personal-access-token'

const ACCESS_FIX =
  'GoDaddy only lets the API manage DNS for accounts that hold at least one domain or are on a plan that ' +
  'grants management access. Create the token while signed in to the GoDaddy account that owns this domain, ' +
  'then run `namewire login godaddy`.'
const SCOPE_FIX =
  `The GoDaddy token is missing a permission. At ${TOKEN_URL} create a token with domains.domain:read and ` +
  'domains.dns:update (or the whole "Domains & DNS" bundle; forwarding the root domain also needs ' +
  'domains.domain:update), then run `namewire login godaddy`.'
const CUSTOMER_FIX =
  'In GoDaddy, click your name (top right): the Customer number is listed there. Run `namewire login godaddy` ' +
  'and enter it, or set GODADDY_SHOPPER_ID.'

const Link = z.looseObject({ rel: z.string(), href: z.string() })
const page = <T extends z.ZodType>(item: T) =>
  z.looseObject({ items: z.array(item), links: z.array(Link).default([]) })

const GdRecord = z.looseObject({
  recordId: z.string().optional(),
  name: z.string(),
  type: z.string(),
  data: z.string(),
  ttl: z.number().optional(),
  priority: z.number().optional(),
  weight: z.number().optional(),
  port: z.number().optional(),
  service: z.string().optional(),
  protocol: z.string().optional(),
  flag: z.number().optional(),
  tag: z.string().optional(),
})
type GdRecord = z.infer<typeof GdRecord>

const GdDomain = z.looseObject({
  domain: z.string(),
  expiresAt: z.string().optional(),
  nameServers: z.array(z.string()).optional(),
})

export interface GoDaddyOptions {
  token: string
  /** `ote` uses GoDaddy's test environment. */
  environment?: 'production' | 'ote'
  /** The account's customer number. Only forwarding needs it, to look up the v2 API's customer ID. */
  shopperId?: string
  fetch?: typeof fetch
  backoffMs?: number
}

export function createGoDaddyProvider({
  token,
  environment = 'production',
  shopperId,
  fetch,
  backoffMs,
}: GoDaddyOptions): Provider {
  const origin = new URL(BASE_URL[environment]).origin
  const options = {
    service: 'GoDaddy',
    baseUrl: BASE_URL[environment],
    headers: { authorization: `Bearer ${token}` },
    mapError: godaddyError,
    fetch,
    backoffMs,
  }
  const http = createHttpClient(options)
  // Writes never retry: a replayed POST creates a duplicate and a replayed DELETE fails with 404.
  const write = createHttpClient({ ...options, retries: 0 })

  async function all<T extends z.ZodType>(path: string, item: T, query: Record<string, number>) {
    const out: z.infer<T>[] = []
    // The first call takes the query; later pages come from the `next` link, which already carries it.
    let next: string | undefined = path
    let q: typeof query | undefined = query
    while (next) {
      const res: z.infer<ReturnType<typeof page<T>>> = await http(next, page(item), { query: q })
      out.push(...res.items)
      const href: string | undefined = res.links.find((l) => l.rel === 'next')?.href
      next = href === next ? undefined : href
      q = undefined
    }
    return out
  }

  const details = (zone: string) => http(`domain-names/${zone}`, GdDomain)

  // Forwarding is v2-only and keyed by a customer UUID that v1 shoppers returns for the customer number.
  // https://developer.godaddy.com/docs/api-users/domains/manage/forwarding
  let customerId: Promise<string> | undefined
  const forwards = (fqdn: string) => {
    if (!shopperId?.trim())
      throw new NamewireError('NOT_CONFIGURED', `GoDaddy needs your customer number to forward ${fqdn}.`, {
        fix: CUSTOMER_FIX,
      })
    customerId ??= http(
      `${origin}/v1/shoppers/${encodeURIComponent(shopperId.trim())}`,
      z.looseObject({ customerId: z.string() }),
      { query: { includes: 'customerId' } },
    ).then((s) => s.customerId)
    customerId.catch(() => {
      customerId = undefined
    })
    return customerId.then((id) => `${origin}/v2/customers/${id}/domains/forwards/${fqdn}`)
  }
  // The reference shows a list; the guide shows one object.
  const Forward = z.looseObject({ fqdn: z.string().optional(), url: z.string() })

  async function assertGoDaddyDns(zone: string) {
    const ns = await details(zone).then(
      (d) => d.nameServers ?? [],
      // A zone hosted at GoDaddy for a domain registered elsewhere has no domain details.
      (e) => {
        if (isNamewireError(e) && e.code === 'ZONE_NOT_FOUND') return []
        throw e
      },
    )
    if (ns.length && !ns.some(isGoDaddyNameserver))
      throw new NamewireError(
        'ZONE_NOT_FOUND',
        `${zone} uses nameservers outside GoDaddy (${ns.join(', ')}), so GoDaddy's DNS records for it have no effect.`,
        {
          fix: 'Connect the provider that runs those nameservers instead, or switch the domain back to GoDaddy nameservers in GoDaddy → Domain → DNS → Nameservers.',
          details: { nameservers: ns },
        },
      )
  }

  async function writeOne(zone: string, change: Change) {
    const path = `zones/${zone}/dns-records`
    if (change.action === 'create')
      return write(path, z.unknown(), { method: 'POST', body: toGoDaddy(change.record, zone) })
    const target = change.action === 'update' ? change.from : change.record
    try {
      if (change.action === 'update')
        await write(`${path}/${idOf(target)}`, z.unknown(), {
          method: 'PUT',
          body: toGoDaddy(change.to, zone),
        })
      else await write(`${path}/${idOf(target)}`, z.unknown(), { method: 'DELETE' })
    } catch (e) {
      // The zone was readable while planning, so a 404 here means the record itself is gone.
      if (isNamewireError(e) && e.code === 'ZONE_NOT_FOUND')
        throw new NamewireError('STALE_PLAN', `${target.name} ${target.type} no longer exists at GoDaddy.`, {
          cause: e,
        })
      throw e
    }
  }

  return {
    id: 'godaddy',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: false,
      apexFlattening: false,
      alias: false,
      minTtl: 600,
    },

    async listDomains() {
      const domains = await all('domain-names', GdDomain, { pageSize: 200 })
      return domains.map((d) => ({
        name: d.domain.toLowerCase(),
        ...(d.expiresAt && { expiresAt: d.expiresAt }),
      }))
    },

    async listRecords(zone) {
      await assertGoDaddyDns(zone)
      const records = await all(`zones/${zone}/dns-records`, GdRecord, { pageSize: 100 })
      return records.flatMap((r) => fromGoDaddy(r, zone) ?? [])
    },

    async applyChanges(zone, changes) {
      for (const change of changes) await writeOne(zone, change)
    },

    getNameservers: async (zone) => (await details(zone)).nameServers ?? [],

    async getForward(fqdn) {
      const url = await forwards(fqdn)
      try {
        const res = await http(url, z.union([Forward, z.array(Forward)]))
        const list = Array.isArray(res) ? res : [res]
        return (list.find((f) => !f.fqdn || f.fqdn.toLowerCase() === fqdn) ?? list[0])?.url
      } catch (e) {
        if (isNamewireError(e) && e.code === 'ZONE_NOT_FOUND') return undefined
        throw e
      }
    },

    async setForward(_zone, fqdn, to) {
      const url = await forwards(fqdn)
      if (to)
        return void (await write(url, z.unknown(), {
          method: 'PUT',
          body: { fqdn, type: 'REDIRECT_PERMANENT', url: to },
        }))
      try {
        await write(url, z.unknown(), { method: 'DELETE' })
      } catch (e) {
        if (!(isNamewireError(e) && e.code === 'ZONE_NOT_FOUND')) throw e
      }
    },
  }
}

export const isGoDaddyNameserver = (ns: string) => /(^|\.)domaincontrol\.com\.?$/i.test(ns)

export function fromGoDaddy(r: GdRecord, zone: string): LiveRecord | undefined {
  if (!isRecordType(r.type)) return undefined
  const type = r.type.toUpperCase() as RecordType
  let name = r.name
  let content = r.data
  let priority = type === 'MX' ? r.priority : undefined
  if (type === 'SRV') {
    // GoDaddy keeps _service._proto apart from the host name.
    const host = name === '@' ? undefined : name
    if (r.service && r.protocol && !name.startsWith(r.service))
      name = [r.service, r.protocol, host].filter(Boolean).join('.')
    content = `${r.weight ?? 0} ${r.port ?? 0} ${r.data}`
    priority = r.priority
  }
  if (type === 'CAA') content = `${r.flag ?? 0} ${r.tag} "${r.data}"`
  const record = normalizeRecord(
    {
      name,
      type,
      content,
      ...(r.ttl !== undefined && { ttl: r.ttl }),
      ...(priority !== undefined && { priority }),
    },
    zone,
  )
  return r.recordId ? { ...record, id: r.recordId } : record
}

export function toGoDaddy(r: DnsRecord, zone: string): Record<string, unknown> {
  const name = relativeName(r.name, zone)
  const base = { name, type: r.type, data: r.content, ttl: clampTtl(r.ttl) }
  switch (r.type) {
    case 'ALIAS':
      throw new NamewireError('VALIDATION', `GoDaddy has no ALIAS records, so ${r.name} can't use one.`, {
        fix: 'Point www at the site and forward the root domain to it in GoDaddy, or move DNS to a provider that supports ALIAS or CNAME flattening.',
      })
    case 'MX':
      return { ...base, priority: r.priority ?? 0 }
    case 'SRV': {
      const [service, protocol, ...host] = name.split('.')
      const [weight, port, target] = r.content.trim().split(/\s+/)
      if (!service?.startsWith('_') || !protocol?.startsWith('_') || !target)
        throw new NamewireError(
          'VALIDATION',
          `SRV needs a _service._proto name and "weight port target" content: ${r.name}.`,
        )
      return {
        ...base,
        name: host.join('.') || '@',
        data: target,
        service,
        protocol,
        priority: r.priority ?? 0,
        weight: Number(weight),
        port: Number(port),
      }
    }
    case 'CAA': {
      const m = /^(\d+)\s+(\S+)\s+"?(.*?)"?$/.exec(r.content.trim())
      if (!m)
        throw new NamewireError('VALIDATION', `CAA content must be 'flags tag "value"', got "${r.content}".`)
      return { ...base, data: m[3], flag: Number(m[1]), tag: m[2] }
    }
    default:
      return base
  }
}

const idOf = (r: LiveRecord) => {
  if (!r.id) throw new NamewireError('STALE_PLAN', `${r.name} ${r.type} has no GoDaddy record ID.`)
  return r.id
}

export function godaddyError(status: number, body: unknown): NamewireError | undefined {
  // The guides document `code`; the v3 OpenAPI error schema calls it `name`.
  const b = (body ?? {}) as { code?: unknown; name?: unknown }
  const code = String(b.code ?? b.name ?? '')
  const message = `GoDaddy said: ${extractMessage(body) ?? (code || `HTTP ${status}`)}`
  const err = (c: ConstructorParameters<typeof NamewireError>[0], fix?: string) =>
    new NamewireError(c, message, { details: body, ...(fix && { fix }) })

  if (status === 401)
    return err(
      'AUTH_FAILED',
      `GoDaddy rejected the token: it may have expired or been revoked, or be a classic sso-key, which Domains v3 refuses. Create a Personal Access Token at ${TOKEN_URL} and run \`namewire login godaddy\`.`,
    )
  if (status === 403)
    return /NOT_ELIGIBLE|ACCESS_DENIED/i.test(code)
      ? err('API_ACCESS_DISABLED', ACCESS_FIX)
      : err('AUTH_FAILED', SCOPE_FIX)
  if (status === 404) return err('ZONE_NOT_FOUND')
  if (status === 409)
    return /not_mutable/i.test(`${code} ${message}`)
      ? err('CONFLICT', "GoDaddy manages this record itself (its NS or SOA) and doesn't allow changing it.")
      : err('CONFLICT')
  if (status === 400 || status === 422) return err('VALIDATION')
  if (status === 429)
    return err(
      'RATE_LIMITED',
      'GoDaddy allows about 60 API requests a minute per token. Wait a minute and run the command again.',
    )
  return undefined
}

export const godaddy = defineProvider({
  id: 'godaddy',
  name: 'GoDaddy',
  tokenUrl: TOKEN_URL,
  docsUrl: 'https://developer.godaddy.com/docs/api-users/domains/manage/dns',
  scopes: ['domains.domain:read', 'domains.dns:update', 'domains.domain:update (to forward a root domain)'],
  credentials: [
    { key: 'token', label: 'Personal Access Token', secret: true, env: 'GODADDY_PAT' },
    {
      key: 'environment',
      label: 'Environment ("ote" for the GoDaddy test API)',
      optional: true,
      env: 'GODADDY_ENVIRONMENT',
    },
    {
      key: 'shopperId',
      label: 'Customer number (click your name in GoDaddy; needed to forward a root domain)',
      optional: true,
      env: 'GODADDY_SHOPPER_ID',
    },
  ],
  setupHint:
    'Create the token on the GoDaddy account that owns the domain; GoDaddy only allows API DNS changes for accounts holding at least one domain.',
  create: (creds) => {
    if (!creds.token) throw new NamewireError('NOT_CONFIGURED', 'No GoDaddy Personal Access Token.')
    const env = creds.environment?.trim().toLowerCase()
    if (env && env !== 'ote' && env !== 'production')
      throw new NamewireError(
        'NOT_CONFIGURED',
        `GoDaddy environment must be "production" or "ote", got "${env}".`,
      )
    return createGoDaddyProvider({
      token: creds.token,
      environment: env === 'ote' ? 'ote' : 'production',
      ...(creds.shopperId && { shopperId: creds.shopperId }),
    })
  },
})

export default godaddy
