import {
  type Change,
  createHttpClient,
  type DnsRecord,
  type Domain,
  defineProvider,
  extractMessage,
  type LiveRecord,
  NamewireError,
  normalizeRecord,
  type Provider,
  type RecordType,
  recordKey,
  relativeName,
} from '@rishicds/namewire-core'
import { z } from 'zod'

export const SANDBOX_URL = 'https://dev.namify.host/api/v1'
export const PRODUCTION_URL = 'https://namify.host/api/v1'

/** Types Namify has add/modify/delete endpoints for. */
const WRITABLE: ReadonlySet<RecordType> = new Set(['A', 'AAAA', 'CNAME', 'MX', 'TXT'])
/** Types read for snapshots and diffs. The listing endpoint returns one type per call. */
const READABLE = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV'] as const

const Orders = z.looseObject({
  total_orders: z.coerce.number().default(0),
  orders: z
    .array(
      z.looseObject({
        order_id: z.coerce.number(),
        domain_name: z.string(),
        expiry_timestamp: z.coerce.number().optional(),
      }),
    )
    .default([]),
})

const NmRecord = z.looseObject({
  type: z.string(),
  host: z.string().default(''),
  value: z.string(),
  time_to_live: z.coerce.number().optional(),
  priority: z.coerce.number().nullish(),
})
type NmRecord = z.infer<typeof NmRecord>
const Records = z.looseObject({ dns_records: z.array(NmRecord).default([]) })
const Envelope = z.looseObject({ status: z.string().optional(), message: z.string().optional() })

export interface NamifyOptions {
  apiKey: string
  /** Partner-account customer whose domain orders namewire manages. */
  customerId: string
  /** Defaults from the key: `nk_test_` keys go to the sandbox, anything else to production. */
  baseUrl?: string
  fetch?: typeof fetch
  backoffMs?: number
}

export function createNamifyProvider({
  apiKey,
  customerId,
  baseUrl,
  fetch,
  backoffMs,
}: NamifyOptions): Provider {
  const opts = {
    service: 'Namify',
    baseUrl: baseUrl || (apiKey.startsWith('nk_test_') ? SANDBOX_URL : PRODUCTION_URL),
    headers: { authorization: `Bearer ${apiKey}` },
    mapError: namifyError,
    fetch,
    backoffMs,
  }
  const http = createHttpClient(opts)
  // Namify DNS writes aren't idempotent and are keyed by value, so a retried write could fail or double up.
  const httpWrite = createHttpClient({ ...opts, retries: 0 })
  const orderIds = new Map<string, number>()

  async function orderId(zone: string): Promise<number> {
    const cached = orderIds.get(zone)
    if (cached) return cached
    // ponytail: only the first page of search results; an exact domain search should never fill a page.
    const { orders } = await http('domains/orders', Orders, {
      query: { customer_id: customerId, search: zone },
    })
    const hit = orders.find((o) => o.domain_name.toLowerCase() === zone)
    if (!hit)
      throw new NamewireError(
        'ZONE_NOT_FOUND',
        `${zone} is not a domain order of Namify customer ${customerId}.`,
        {
          fix: 'Check NAMIFY_CUSTOMER_ID is the customer who owns this domain, then run `namewire login namify` again.',
        },
      )
    orderIds.set(zone, hit.order_id)
    return hit.order_id
  }

  async function list(zone: string, type: (typeof READABLE)[number]) {
    const { dns_records } = await http('dns/dns-records', Records, {
      query: { order_id: await orderId(zone), record_type: type },
    })
    // Keep only the asked-for type, in case the filter is ever ignored.
    return dns_records.filter((r) => r.type.toUpperCase() === type).map((r) => fromNamify(r, zone))
  }

  async function write(order: number, zone: string, change: Change) {
    const record = change.action === 'update' ? change.to : change.record
    const path = `dns/${record.type.toLowerCase()}-record`
    const { value, ...rest } = toNamify(record, zone, order)
    const body =
      change.action === 'delete'
        ? { order_id: order, host: rest.host, value }
        : change.action === 'update'
          ? { ...rest, current_value: change.from.content, new_value: value }
          : { ...rest, value }
    const method = change.action === 'delete' ? 'DELETE' : change.action === 'update' ? 'PUT' : 'POST'
    const res = await httpWrite(path, Envelope, { method, body })
    if (res.status?.toUpperCase() === 'ERROR') throw namifyError(200, res)
  }

  return {
    id: 'namify',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: false,
      apexFlattening: false,
      alias: false,
      minTtl: 300,
    },

    async listDomains() {
      const out: Domain[] = []
      for (let page = 1; ; page++) {
        const res = await http('domains/orders', Orders, { query: { customer_id: customerId, page } })
        for (const o of res.orders) {
          const name = o.domain_name.toLowerCase()
          orderIds.set(name, o.order_id)
          out.push({
            name,
            ...(o.expiry_timestamp && { expiresAt: new Date(o.expiry_timestamp * 1000).toISOString() }),
          })
        }
        if (res.orders.length === 0 || out.length >= res.total_orders) return out
      }
    },

    async listRecords(zone) {
      await orderId(zone) // one lookup; the parallel reads below then hit the cache
      return (await Promise.all(READABLE.map((t) => list(zone, t)))).flat()
    },

    async applyChanges(zone, changes) {
      // Refuse the whole set before the first write, so a plan never half-applies.
      assertWritable(zone, changes)
      const order = await orderId(zone)
      for (const change of changes) await write(order, zone, change)
    },

    async validateChanges(zone, changes) {
      assertWritable(zone, changes)
    },

    // Namify has no nameserver endpoint; the zone's own apex NS records are the closest read.
    getNameservers: async (zone) =>
      (await list(zone, 'NS')).filter((r) => r.name === zone).map((r) => r.content),
  }
}

/** Throws one VALIDATION error naming every change Namify's API can't make. Reads nothing. */
export function assertWritable(zone: string, changes: readonly Change[]): void {
  const refused = changes.flatMap((c) => {
    const r = c.action === 'update' ? c.to : c.record
    if (!WRITABLE.has(r.type))
      return [`${c.action} ${r.type} ${r.name}: Namify's API can't write ${r.type} records`]
    if (c.action === 'update' && (c.from.type !== c.to.type || c.from.name !== c.to.name))
      return [`${c.action} ${r.type} ${r.name}: Namify can only change a record's value in place`]
    return []
  })
  if (refused.length === 0) return
  throw new NamewireError(
    'VALIDATION',
    `Namify can't make ${refused.length === 1 ? 'this change' : 'these changes'}: ${refused.join('; ')}.`,
    {
      fix: `Make ${refused.length === 1 ? 'it' : 'them'} by hand in the Namify dashboard for ${zone}, then make a new plan. Nothing was changed.`,
      details: refused,
    },
  )
}

export function fromNamify(r: NmRecord, zone: string): LiveRecord {
  const type = r.type.toUpperCase() as RecordType
  const record = normalizeRecord(
    {
      name: r.host,
      type,
      content: r.value,
      ...(r.time_to_live && { ttl: r.time_to_live }),
      ...((type === 'MX' || type === 'SRV') && r.priority != null && { priority: r.priority }),
    },
    zone,
  )
  // Namify records have no IDs: updates and deletes are keyed by host and value.
  return { ...record, id: recordKey(record) }
}

export function toNamify(r: DnsRecord, zone: string, order: number) {
  return {
    order_id: order,
    host: relativeName(r.name, zone),
    value: r.content,
    ...(r.ttl !== undefined && { time_to_live: r.ttl }),
    ...(r.type === 'MX' && { priority: r.priority ?? 0 }),
  }
}

export function namifyError(status: number, body: unknown): NamewireError {
  // A 401 can come back as an HTML page; don't quote that.
  const said = typeof body === 'string' ? undefined : extractMessage(body)
  const message = `Namify said: ${said ?? `HTTP ${status}`}`
  const err = (c: ConstructorParameters<typeof NamewireError>[0], fix?: string) =>
    new NamewireError(c, message, { details: body, ...(fix && { fix }) })
  const text = `${said ?? ''} ${(body as { code?: string } | undefined)?.code ?? ''}`

  if (status === 401) return err('AUTH_FAILED')
  if (status === 403 && /environment/i.test(text))
    return err(
      'AUTH_FAILED',
      'This key is for the other Namify environment: nk_test_ keys only work in the sandbox, nk_live_ keys only in production. Use the matching key, or set NAMIFY_BASE_URL.',
    )
  if (status === 403)
    return err(
      'AUTH_FAILED',
      'The Namify key is valid but not allowed to do this. Check the key in Settings → API Key.',
    )
  if (status === 429) return err('RATE_LIMITED')
  if (/invalid order id/i.test(text))
    return err(
      'ZONE_NOT_FOUND',
      'This domain is not an order under your Namify partner account. Check NAMIFY_CUSTOMER_ID is the customer who owns it.',
    )
  if (/invalid customer id/i.test(text))
    return err(
      'NOT_CONFIGURED',
      'Namify does not know this customer ID. Set NAMIFY_CUSTOMER_ID to the customer who owns the domains, then run `namewire login namify` again.',
    )
  if (/activat/i.test(text))
    return err(
      'API_ACCESS_DISABLED',
      'DNS is not turned on for this domain at Namify. Activate DNS for it (POST /api/v1/dns/activate, once per domain), then run the command again.',
    )
  if (/duplicate/i.test(text)) return err('CONFLICT')
  if (status === 422 || status === 400) return err('VALIDATION')
  return err('PROVIDER_ERROR')
}

export const namify = defineProvider({
  id: 'namify',
  name: 'Namify',
  tokenUrl: 'https://docs.namify.tech/authentication',
  docsUrl: 'https://docs.namify.tech/api-overview',
  scopes: ['Partner API key (Settings → API Key); nk_test_ for the sandbox, nk_live_ for production'],
  credentials: [
    { key: 'apiKey', label: 'API key', secret: true, env: 'NAMIFY_API_KEY' },
    { key: 'customerId', label: 'Customer ID that owns the domains', env: 'NAMIFY_CUSTOMER_ID' },
    {
      key: 'baseUrl',
      label: 'API base URL (overrides the one picked from the key)',
      optional: true,
      env: 'NAMIFY_BASE_URL',
    },
  ],
  setupHint: 'DNS must be activated once per domain at Namify before records can be read or written.',
  create: (creds) => {
    if (!creds.apiKey || !creds.customerId)
      throw new NamewireError('NOT_CONFIGURED', 'Namify needs an API key and a customer ID.')
    return createNamifyProvider({
      apiKey: creds.apiKey,
      customerId: creds.customerId,
      baseUrl: creds.baseUrl,
    })
  },
})

export default namify
