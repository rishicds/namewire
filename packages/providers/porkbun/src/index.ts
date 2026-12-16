import {
  type Change,
  createHttpClient,
  type DnsRecord,
  type Domain,
  DomainkitError,
  defineProvider,
  isRecordType,
  type LiveRecord,
  normalizeRecord,
  type Provider,
  type RecordType,
  relativeName,
} from '@domainkit/core'
import { z } from 'zod'

const PAGE = 1000

const OPT_IN_FIX =
  'Porkbun only lets the API touch domains opted in to API access. At porkbun.com open Domain Management, ' +
  'click Details on this domain and turn on API Access, or use "Opt In All Domains". Then run the command again.'

const DomainList = z.looseObject({
  domains: z.array(z.looseObject({ domain: z.string(), expireDate: z.string().optional() })).default([]),
})

const RecordList = z.looseObject({
  records: z.array(
    z.looseObject({
      id: z.coerce.string(),
      name: z.string(),
      type: z.string(),
      content: z.string(),
      ttl: z.coerce.number().optional(),
      prio: z.coerce.number().nullish(),
    }),
  ),
})
type PbRecord = z.infer<typeof RecordList>['records'][number]

const Nameservers = z.looseObject({ ns: z.array(z.string()).default([]) })
const Write = z.looseObject({ wouldSucceed: z.boolean().optional(), message: z.string().optional() })

export interface PorkbunOptions {
  apiKey: string
  secretKey: string
  fetch?: typeof fetch
  backoffMs?: number
}

export function createPorkbunProvider({ apiKey, secretKey, fetch, backoffMs }: PorkbunOptions): Provider {
  const http = createHttpClient({
    service: 'Porkbun',
    baseUrl: 'https://api.porkbun.com/api/json/v3',
    mapError: porkbunError,
    fetch,
    backoffMs,
  })

  // Porkbun can answer HTTP 200 with {status: "ERROR"}, so the envelope is checked before the schema.
  async function call<S extends z.ZodType>(
    path: string,
    schema: S,
    body: object = {},
    write = false,
  ): Promise<z.infer<S>> {
    const raw = await http(path, z.unknown(), {
      method: 'POST',
      body: { apikey: apiKey, secretapikey: secretKey, ...body },
      // Retries of a create must not create twice.
      ...(write && { headers: { 'idempotency-key': globalThis.crypto.randomUUID() } }),
    })
    if ((raw as { status?: string } | undefined)?.status !== 'SUCCESS') throw porkbunError(200, raw)
    const parsed = schema.safeParse(raw)
    if (!parsed.success) {
      throw new DomainkitError(
        'PROVIDER_ERROR',
        "Porkbun returned a response domainkit doesn't understand.",
        {
          details: parsed.error.issues.slice(0, 3),
        },
      )
    }
    return parsed.data
  }

  async function write(zone: string, change: Change, dryRun: boolean) {
    const extra = dryRun ? { dryRun: true } : {}
    const res =
      change.action === 'delete'
        ? await call(`dns/delete/${zone}/${idOf(change.record)}`, Write, extra, true)
        : change.action === 'update'
          ? await call(
              `dns/edit/${zone}/${idOf(change.from)}`,
              Write,
              { ...toPorkbun(change.to, zone), ...extra },
              true,
            )
          : await call(`dns/create/${zone}`, Write, { ...toPorkbun(change.record, zone), ...extra }, true)
    if (dryRun && res.wouldSucceed === false) {
      throw new DomainkitError(
        'VALIDATION',
        `Porkbun would refuse this change: ${res.message ?? summary(change)}`,
        {
          details: res,
        },
      )
    }
  }

  return {
    id: 'porkbun',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: true,
      apexFlattening: false,
      alias: true,
      minTtl: 600,
    },

    async listDomains() {
      const out: Domain[] = []
      for (let start = 0; ; start += PAGE) {
        const { domains } = await call('domain/listAll', DomainList, { start })
        out.push(
          ...domains.map((d) => ({
            name: d.domain.toLowerCase(),
            ...(d.expireDate && { expiresAt: d.expireDate }),
          })),
        )
        if (domains.length < PAGE) return out
      }
    },

    async listRecords(zone) {
      const { records } = await call(`dns/retrieve/${zone}`, RecordList)
      return records.flatMap((r) => fromPorkbun(r, zone) ?? [])
    },

    async applyChanges(zone, changes) {
      for (const change of changes) await write(zone, change, false)
    },

    // ponytail: each change is rehearsed alone, so a create that only works after an earlier delete in the
    // same plan (A → CNAME) may be refused here; batch-aware validation needs Porkbun to rehearse sequences.
    async validateChanges(zone, changes) {
      for (const change of changes) await write(zone, change, true)
    },

    getNameservers: async (zone) => (await call(`domain/getNs/${zone}`, Nameservers)).ns,
  }
}

export function fromPorkbun(r: PbRecord, zone: string): LiveRecord | undefined {
  if (!isRecordType(r.type)) return undefined
  const type = r.type.toUpperCase() as RecordType
  return normalizeRecord(
    {
      id: r.id,
      // Retrieve returns the full name; writes take only the subdomain part.
      name: r.name,
      type,
      content: r.content,
      ...(r.ttl && { ttl: r.ttl }),
      ...((type === 'MX' || type === 'SRV') && r.prio != null && { priority: r.prio }),
    },
    zone,
  )
}

export function toPorkbun(r: DnsRecord, zone: string) {
  const name = relativeName(r.name, zone)
  return {
    name: name === '@' ? '' : name,
    type: r.type,
    content: r.content,
    ...(r.ttl !== undefined && { ttl: r.ttl }),
    ...((r.type === 'MX' || r.type === 'SRV') && { prio: r.priority ?? 0 }),
  }
}

const idOf = (r: LiveRecord) => {
  if (!r.id) throw new DomainkitError('STALE_PLAN', `${r.name} ${r.type} has no Porkbun record ID.`)
  return r.id
}

const summary = (c: Change) => {
  const r = c.action === 'update' ? c.to : c.record
  return `${c.action} ${r.type} ${r.name}`
}

export function porkbunError(status: number, body: unknown): DomainkitError {
  const { code = '', message: said = '' } = (body ?? {}) as { code?: string; message?: string }
  const message = `Porkbun said: ${said || `HTTP ${status}`}`
  const err = (c: ConstructorParameters<typeof DomainkitError>[0], fix?: string) =>
    new DomainkitError(c, message, { details: body, ...(fix && { fix }) })

  // Older responses carry only a message, so match its wording too.
  if (code === 'API_ACCESS_DISABLED' || /api access|opted in/i.test(said))
    return err('API_ACCESS_DISABLED', OPT_IN_FIX)
  if (code.startsWith('INVALID_API_KEYS') || code === 'MISSING_SECRETAPIKEY' || /invalid api key/i.test(said))
    return err('AUTH_FAILED')
  if (code === 'IP_NOT_ALLOWED')
    return err(
      'IP_NOT_WHITELISTED',
      "This Porkbun key is limited to certain IPs. Add this machine's IP to the key, or create a new key.",
    )
  if (code === 'DOMAIN_NOT_ALLOWED')
    return err(
      'AUTH_FAILED',
      'This Porkbun key is limited to other domains. Add this domain to the key, or create a new key.',
    )
  if (code === 'DOMAIN_NOT_FOUND' || code === 'INVALID_DOMAIN') return err('ZONE_NOT_FOUND')
  if (code === 'DUPLICATE_RECORD') return err('CONFLICT')
  if (code === 'RATE_LIMIT_EXCEEDED' || status === 429) return err('RATE_LIMITED')
  if (status === 401 || status === 403) return err('AUTH_FAILED')
  return err('PROVIDER_ERROR')
}

export const porkbun = defineProvider({
  id: 'porkbun',
  name: 'Porkbun',
  tokenUrl: 'https://porkbun.com/account/api',
  docsUrl: 'https://porkbun.com/api/json/v3/documentation',
  scopes: ['Limit the key to the domains domainkit should manage'],
  credentials: [
    { key: 'apiKey', label: 'API key', secret: true, env: 'PORKBUN_API_KEY' },
    { key: 'secretKey', label: 'Secret API key', secret: true, env: 'PORKBUN_SECRET_API_KEY' },
  ],
  setupHint:
    'Each domain must be opted in: Domain Management → Details → API Access (or "Opt In All Domains").',
  create: (creds) => {
    if (!creds.apiKey || !creds.secretKey)
      throw new DomainkitError('NOT_CONFIGURED', 'Porkbun needs an API key and a secret key.')
    return createPorkbunProvider({ apiKey: creds.apiKey, secretKey: creds.secretKey })
  },
})

export default porkbun
