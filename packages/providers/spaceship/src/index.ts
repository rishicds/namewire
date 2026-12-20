import {
  createHttpClient,
  type DnsRecord,
  type Domain,
  defineProvider,
  extractMessage,
  isRecordType,
  type LiveRecord,
  NamewireError,
  normalizeRecord,
  type Provider,
  type RecordType,
  recordKey,
  relativeName,
} from '@rishicds/namewire-core'
import { z } from 'zod'

// Spaceship accepts TTLs from 60 to 3600 seconds only.
const clampTtl = (ttl = 3600) => Math.min(3600, Math.max(60, ttl))

const Item = z.looseObject({
  type: z.string(),
  name: z.string(),
  ttl: z.number().optional(),
  address: z.string().optional(),
  cname: z.string().optional(),
  aliasName: z.string().optional(),
  value: z.string().optional(),
  exchange: z.string().optional(),
  preference: z.number().optional(),
  nameserver: z.string().optional(),
  flag: z.number().optional(),
  tag: z.string().optional(),
  service: z.string().optional(),
  protocol: z.string().optional(),
  priority: z.number().optional(),
  weight: z.number().optional(),
  port: z.number().optional(),
  target: z.string().optional(),
})
type Item = z.infer<typeof Item>

const page = <T extends z.ZodType>(item: T) => z.looseObject({ items: z.array(item), total: z.number() })
const DomainItem = z.looseObject({ name: z.string(), expirationDate: z.string().optional() })
const DomainInfo = z.looseObject({
  nameservers: z.looseObject({ hosts: z.array(z.string()).default([]) }).optional(),
})

export interface SpaceshipOptions {
  apiKey: string
  apiSecret: string
  fetch?: typeof fetch
  backoffMs?: number
}

export function createSpaceshipProvider({ apiKey, apiSecret, fetch, backoffMs }: SpaceshipOptions): Provider {
  const http = createHttpClient({
    service: 'Spaceship',
    baseUrl: 'https://spaceship.dev/api',
    headers: { 'X-Api-Key': apiKey, 'X-Api-Secret': apiSecret },
    mapError,
    fetch,
    backoffMs,
  })

  async function all<T extends z.ZodType>(path: string, item: T, take: number) {
    const out: z.infer<T>[] = []
    for (let skip = 0; ; ) {
      const res = await http(path, page(item), { query: { take, skip } })
      out.push(...res.items)
      skip += res.items.length
      if (res.items.length === 0 || skip >= res.total) return out
    }
  }

  return {
    id: 'spaceship',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: false,
      apexFlattening: false,
      alias: true,
      minTtl: 60,
    },

    async listDomains() {
      const domains = await all('v1/domains', DomainItem, 100)
      return domains.map(
        (d): Domain => ({
          name: d.name.toLowerCase(),
          ...(d.expirationDate && { expiresAt: d.expirationDate }),
        }),
      )
    },

    async listRecords(zone) {
      const items = await all(`v1/dns/records/${zone}`, Item, 500)
      return items.flatMap((i) => fromSpaceship(i, zone) ?? [])
    },

    async applyChanges(zone, changes) {
      const deletes: DnsRecord[] = []
      const puts: DnsRecord[] = []
      for (const c of changes) {
        if (c.action === 'delete') deletes.push(c.record)
        if (c.action === 'create') puts.push(c.record)
        if (c.action === 'update') {
          // Records have no IDs: a PUT of the same record only changes its TTL, anything else is delete + add.
          if (recordKey(normalizeRecord(c.from, zone)) !== recordKey(normalizeRecord(c.to, zone)))
            deletes.push(c.from)
          puts.push(c.to)
        }
      }
      if (deletes.length) {
        const body = deletes.map((r) => {
          const { ttl: _, ...item } = toSpaceship(r, zone)
          return item
        })
        await http(`v1/dns/records/${zone}`, z.unknown(), { method: 'DELETE', body })
      }
      if (puts.length) {
        // force:true turns off Spaceship's conflict checker and can silently replace records. Never send it.
        const body = { force: false, items: puts.map((r) => toSpaceship(r, zone)) }
        await http(`v1/dns/records/${zone}`, z.unknown(), { method: 'PUT', body })
      }
    },

    async getNameservers(zone) {
      const info = await http(`v1/domains/${zone}`, DomainInfo)
      return info.nameservers?.hosts ?? []
    },
  }
}

export function fromSpaceship(i: Item, zone: string): LiveRecord | undefined {
  if (!isRecordType(i.type)) return undefined
  const type = i.type.toUpperCase() as RecordType
  let name = i.name
  let priority: number | undefined
  let content: string | undefined
  switch (type) {
    case 'A':
    case 'AAAA':
      content = i.address
      break
    case 'CNAME':
      content = i.cname
      break
    case 'ALIAS':
      content = i.aliasName
      break
    case 'TXT':
      content = i.value
      break
    case 'NS':
      content = i.nameserver
      break
    case 'MX':
      content = i.exchange
      priority = i.preference
      break
    case 'CAA':
      content = `${i.flag} ${i.tag} "${i.value}"`
      break
    case 'SRV':
      // Spaceship keeps _service._proto apart from the host name.
      name = [i.service, i.protocol, i.name === '@' ? undefined : i.name].filter(Boolean).join('.')
      content = `${i.weight} ${i.port} ${i.target}`
      priority = i.priority
      break
  }
  if (content === undefined) return undefined
  const record = normalizeRecord(
    {
      name,
      type,
      content,
      ...(i.ttl !== undefined && { ttl: i.ttl }),
      ...(priority !== undefined && { priority }),
    },
    zone,
  )
  // Spaceship has no record IDs; the record's identity stands in so plans and the contract can refer to it.
  return { ...record, id: recordKey(record) }
}

export function toSpaceship(r: DnsRecord, zone: string): Record<string, unknown> {
  const name = relativeName(r.name, zone)
  const base = { type: r.type, name, ttl: clampTtl(r.ttl) }
  switch (r.type) {
    case 'A':
    case 'AAAA':
      return { ...base, address: r.content }
    case 'CNAME':
      return { ...base, cname: r.content }
    case 'ALIAS':
      return { ...base, aliasName: r.content }
    case 'TXT':
      return { ...base, value: r.content }
    case 'NS':
      return { ...base, nameserver: r.content }
    case 'MX':
      return { ...base, exchange: r.content, preference: r.priority ?? 0 }
    case 'CAA': {
      const m = /^(\d+)\s+(\S+)\s+"?(.*?)"?$/.exec(r.content.trim())
      if (!m)
        throw new NamewireError('VALIDATION', `CAA content must be 'flags tag "value"', got "${r.content}".`)
      return { ...base, flag: Number(m[1]), tag: m[2], value: m[3] }
    }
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
        service,
        protocol,
        priority: r.priority ?? 0,
        weight: Number(weight),
        port: Number(port),
        target,
      }
    }
  }
}

function mapError(status: number, body: unknown): NamewireError | undefined {
  const message = `Spaceship said: ${extractMessage(body) ?? `HTTP ${status}`}`
  if (status === 403)
    return new NamewireError('AUTH_FAILED', message, {
      fix: 'The Spaceship key lacks a scope. In API Manager, give it dnsrecords:read, dnsrecords:write and domains:read.',
      details: body,
    })
  if (status === 404) return new NamewireError('ZONE_NOT_FOUND', message, { details: body })
  if (status === 422) {
    const fields = (body as { data?: { field: string; details: string }[] } | undefined)?.data ?? []
    const why = fields.map((f) => `${f.field}: ${f.details}`).join('; ')
    return new NamewireError('VALIDATION', why ? `${message} (${why})` : message, { details: body })
  }
  return undefined
}

export const spaceship = defineProvider({
  id: 'spaceship',
  name: 'Spaceship',
  tokenUrl: 'https://www.spaceship.com/application/api-manager/',
  docsUrl: 'https://docs.spaceship.dev/',
  scopes: ['dnsrecords:read', 'dnsrecords:write', 'domains:read'],
  credentials: [
    { key: 'apiKey', label: 'API key', secret: true, env: 'SPACESHIP_API_KEY' },
    { key: 'apiSecret', label: 'API secret', secret: true, env: 'SPACESHIP_API_SECRET' },
  ],
  create: (creds) => {
    if (!creds.apiKey || !creds.apiSecret)
      throw new NamewireError('NOT_CONFIGURED', 'Spaceship needs an API key and secret.')
    return createSpaceshipProvider({ apiKey: creds.apiKey, apiSecret: creds.apiSecret })
  },
})

export default spaceship
