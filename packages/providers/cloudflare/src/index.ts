import {
  type Change,
  createHttpClient,
  type DnsRecord,
  DomainkitError,
  defineProvider,
  isRecordType,
  type LiveRecord,
  normalizeRecord,
  type Provider,
  type Quote,
  type RecordType,
} from '@domainkit/core'
import { z } from 'zod'

const PROXIABLE: ReadonlySet<RecordType> = new Set(['A', 'AAAA', 'CNAME'])
const AUTH_CODES = new Set([6003, 6111, 9109, 10000])
const CONFLICT_CODES = new Set([81053, 81054, 81057, 81058])

const Zone = z.looseObject({
  id: z.string(),
  name: z.string(),
  name_servers: z.array(z.string()).default([]),
  account: z.looseObject({ id: z.string() }),
})
type Zone = z.infer<typeof Zone>

const CfRecord = z.looseObject({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  content: z.string().default(''),
  ttl: z.number(),
  proxied: z.boolean().optional(),
  priority: z.number().optional(),
  data: z
    .looseObject({
      flags: z.number().optional(),
      tag: z.string().optional(),
      value: z.string().optional(),
      priority: z.number().optional(),
      weight: z.number().optional(),
      port: z.number().optional(),
      target: z.string().optional(),
    })
    .optional(),
})
type CfRecord = z.infer<typeof CfRecord>

const page = <T extends z.ZodType>(item: T) =>
  z.looseObject({ result: z.array(item), result_info: z.looseObject({ total_pages: z.number() }).optional() })

const DomainCheck = z.looseObject({
  result: z.looseObject({
    domains: z.array(
      z.looseObject({
        name: z.string(),
        registrable: z.boolean(),
        tier: z.string().optional(),
        reason: z.string().optional(),
        pricing: z.looseObject({ currency: z.string(), registration_cost: z.string() }).optional(),
      }),
    ),
  }),
})

export interface CloudflareOptions {
  token: string
  fetch?: typeof fetch
  backoffMs?: number
}

export function createCloudflareProvider({ token, fetch, backoffMs }: CloudflareOptions): Provider {
  const http = createHttpClient({
    service: 'Cloudflare',
    baseUrl: 'https://api.cloudflare.com/client/v4',
    headers: { authorization: `Bearer ${token}` },
    mapError,
    fetch,
    backoffMs,
  })
  const zones = new Map<string, Zone>()

  async function all<T extends z.ZodType>(
    path: string,
    item: T,
    query: Record<string, string | number> = {},
  ) {
    const out: z.infer<T>[] = []
    for (let p = 1; ; p++) {
      const res = await http(path, page(item), { query: { ...query, page: p } })
      out.push(...res.result)
      if (!res.result_info || p >= res.result_info.total_pages) return out
    }
  }

  async function listZones() {
    // per_page 50 is the /zones maximum.
    const list = await all('zones', Zone, { per_page: 50 })
    for (const z of list) zones.set(z.name, z)
    return list
  }

  async function zoneFor(name: string): Promise<Zone> {
    const cached = zones.get(name)
    if (cached) return cached
    const [found] = await all('zones', Zone, { name, per_page: 50 })
    if (!found) throw new DomainkitError('ZONE_NOT_FOUND', `Cloudflare has no zone ${name} for this token.`)
    zones.set(name, found)
    return found
  }

  return {
    id: 'cloudflare',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: false,
      apexFlattening: true,
      minTtl: 60,
    },

    listDomains: async () => (await listZones()).map((z) => ({ name: z.name })),

    async listRecords(zone) {
      const { id } = await zoneFor(zone)
      const records = await all(`zones/${id}/dns_records`, CfRecord, { per_page: 5000 })
      return records.flatMap((r) => fromCloudflare(r, zone) ?? [])
    },

    async applyChanges(zone, changes) {
      const { id } = await zoneFor(zone)
      const body = batch(changes)
      if (Object.keys(body).length === 0) return
      await http(`zones/${id}/dns_records/batch`, z.unknown(), { method: 'POST', body })
    },

    getNameservers: async (zone) => (await zoneFor(zone)).name_servers,

    async checkAvailability(names) {
      // The Registrar API is account-scoped; any zone tells us the account.
      const account = zones.values().next().value?.account.id ?? (await listZones())[0]?.account.id
      if (!account)
        throw new DomainkitError(
          'ZONE_NOT_FOUND',
          'This Cloudflare token sees no zones, so its account is unknown.',
        )
      const quotes: Quote[] = []
      for (let i = 0; i < names.length; i += 20) {
        const res = await http(`accounts/${account}/registrar/domain-check`, DomainCheck, {
          method: 'POST',
          body: { domains: names.slice(i, i + 20) },
        })
        for (const d of res.result.domains) {
          quotes.push({
            name: d.name,
            available: d.registrable,
            premium: d.tier === 'premium' || d.reason === 'domain_premium',
            ...(d.pricing && {
              price: { amount: Number(d.pricing.registration_cost), currency: d.pricing.currency },
            }),
          })
        }
      }
      return quotes
    },
  }
}

/** Deletes, patches and posts run in that order in one transaction, matching the plan's order. */
export function batch(changes: readonly Change[]) {
  const deletes: { id: string }[] = []
  const patches: Record<string, unknown>[] = []
  const posts: Record<string, unknown>[] = []
  for (const c of changes) {
    if (c.action === 'delete') deletes.push({ id: idOf(c.record) })
    if (c.action === 'update') patches.push({ id: idOf(c.from), ...toCloudflare(c.to) })
    if (c.action === 'create') posts.push(toCloudflare(c.record))
  }
  return {
    ...(deletes.length && { deletes }),
    ...(patches.length && { patches }),
    ...(posts.length && { posts }),
  }
}

export function fromCloudflare(r: CfRecord, zone: string): LiveRecord | undefined {
  if (!isRecordType(r.type)) return undefined
  const type = r.type.toUpperCase() as RecordType
  let content = r.content
  let priority = type === 'MX' ? r.priority : undefined
  if (type === 'SRV' && r.data) {
    priority = r.data.priority
    content = `${r.data.weight} ${r.data.port} ${r.data.target}`
  }
  if (type === 'CAA' && r.data) content = `${r.data.flags} ${r.data.tag} "${r.data.value}"`
  return normalizeRecord(
    {
      id: r.id,
      name: r.name,
      type,
      content,
      // TTL 1 means "automatic" on Cloudflare.
      ...(r.ttl !== 1 && { ttl: r.ttl }),
      ...(priority !== undefined && { priority }),
      ...(PROXIABLE.has(type) && r.proxied !== undefined && { proxied: r.proxied }),
    },
    zone,
  )
}

export function toCloudflare(r: DnsRecord): Record<string, unknown> {
  // Cloudflare has no ALIAS type; a CNAME at the apex is flattened instead.
  const base = { name: r.name, type: r.type === 'ALIAS' ? 'CNAME' : r.type, ttl: r.ttl ?? 1 }
  const proxied = PROXIABLE.has(r.type) && r.proxied !== undefined ? { proxied: r.proxied } : {}
  switch (r.type) {
    case 'MX':
      return { ...base, content: r.content, priority: r.priority ?? 0 }
    case 'TXT':
      return { ...base, content: quoteTxt(r.content) }
    case 'SRV': {
      const [weight, port, target] = r.content.trim().split(/\s+/)
      if (!target)
        throw new DomainkitError(
          'VALIDATION',
          `SRV content must be "weight port target", got "${r.content}".`,
        )
      return {
        ...base,
        data: { priority: r.priority ?? 0, weight: Number(weight), port: Number(port), target },
      }
    }
    case 'CAA': {
      const m = /^(\d+)\s+(\S+)\s+"?(.*?)"?$/.exec(r.content.trim())
      if (!m)
        throw new DomainkitError('VALIDATION', `CAA content must be 'flags tag "value"', got "${r.content}".`)
      return { ...base, data: { flags: Number(m[1]), tag: m[2], value: m[3] } }
    }
    default:
      return { ...base, content: r.content, ...proxied }
  }
}

/** Cloudflare warns on unquoted TXT; strings over 255 characters must be split into quoted chunks. */
const quoteTxt = (value: string) =>
  (value.match(/[\s\S]{1,255}/g) ?? [''])
    .map((s) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`)
    .join(' ')

const idOf = (r: LiveRecord) => {
  if (!r.id) throw new DomainkitError('STALE_PLAN', `${r.name} ${r.type} has no Cloudflare record ID.`)
  return r.id
}

function mapError(status: number, body: unknown): DomainkitError | undefined {
  const errors = (body as { errors?: { code?: number; message?: string }[] } | undefined)?.errors ?? []
  const first = errors[0]
  // 403 keeps the default mapping, whose fix explains the missing permission.
  if (!first || status === 403) return undefined
  const message = `Cloudflare said: ${first.message ?? `HTTP ${status}`}`
  if (errors.some((e) => e.code !== undefined && AUTH_CODES.has(e.code)))
    return new DomainkitError('AUTH_FAILED', message, { details: body })
  if (errors.some((e) => e.code !== undefined && CONFLICT_CODES.has(e.code)))
    return new DomainkitError('CONFLICT', message, { details: body })
  if (status === 400) return new DomainkitError('VALIDATION', message, { details: body })
  return undefined
}

export const cloudflare = defineProvider({
  id: 'cloudflare',
  name: 'Cloudflare',
  tokenUrl: 'https://dash.cloudflare.com/profile/api-tokens',
  docsUrl: 'https://developers.cloudflare.com/api/resources/dns/subresources/records/',
  scopes: ['Zone → Zone → Read', 'Zone → DNS → Edit'],
  credentials: [{ key: 'token', label: 'API token', secret: true, env: 'CLOUDFLARE_API_TOKEN' }],
  setupHint: 'Create a custom token and limit "Zone Resources" to the domains domainkit should manage.',
  create: (creds) => {
    if (!creds.token) throw new DomainkitError('NOT_CONFIGURED', 'No Cloudflare API token.')
    return createCloudflareProvider({ token: creds.token })
  },
})

export default cloudflare
