import {
  type Change,
  createHttpClient,
  type DnsRecord,
  type Domain,
  defineProvider,
  extractMessage,
  isNamewireError,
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

const TOKEN_URL = 'https://hpanel.hostinger.com/profile/api'

// Hostinger's own nameservers (ns1/ns2.dns-parking.com, a/b.dns-parking.com).
const HOSTINGER_NS = /(^|\.)dns-parking\.com\.?$/i

const RRSet = z.looseObject({
  name: z.string(),
  type: z.string(),
  ttl: z.number().optional(),
  records: z
    .array(z.looseObject({ content: z.string(), is_disabled: z.boolean().optional() }))
    .nullish()
    .transform((r) => r ?? []),
})
type RRSet = z.infer<typeof RRSet>

const DomainItem = z.looseObject({ domain: z.string().nullish(), expires_at: z.string().nullish() })
const DomainDetails = z.looseObject({
  name_servers: z.record(z.string(), z.unknown()).nullish(),
})

export interface HostingerOptions {
  token: string
  fetch?: typeof fetch
  /** Base wait for retries and for the zone to settle after a write. Tests set 0. */
  backoffMs?: number
}

export function createHostingerProvider({ token, fetch, backoffMs }: HostingerOptions): Provider {
  const http = createHttpClient({
    service: 'Hostinger',
    baseUrl: 'https://developers.hostinger.com/api',
    headers: { authorization: `Bearer ${token}` },
    mapError: hostingerError,
    fetch,
    backoffMs,
  })
  const settleMs = backoffMs ?? 3000

  const listRecords = async (zone: string) =>
    (await http(`dns/v1/zones/${zone}`, z.array(RRSet))).flatMap((s) => fromHostinger(s, zone))

  async function getNameservers(zone: string) {
    const d = await http(`domains/v1/portfolio/${zone}`, DomainDetails)
    return Object.values(d.name_servers ?? {}).filter((n): n is string => typeof n === 'string' && !!n)
  }

  return {
    id: 'hostinger',
    capabilities: {
      register: false,
      dns: true,
      nameservers: false,
      dryRun: true,
      apexFlattening: false,
      alias: true,
      // Not documented by Hostinger; 300 is a safe floor (hPanel's default is 14400).
      minTtl: 300,
    },

    async listDomains() {
      const items = await http('domains/v1/portfolio', z.array(DomainItem))
      const seen = new Set<string>()
      return items.flatMap((d): Domain[] => {
        const name = d.domain?.toLowerCase()
        if (!name || seen.has(name)) return []
        seen.add(name)
        return [{ name, ...(d.expires_at && { expiresAt: d.expires_at }) }]
      })
    },

    listRecords,

    /**
     * Never uses `PUT /zones/{domain}` (deprecated, and its `overwrite` defaults to true, which replaces
     * every value at a name+type). Each change goes through a per-value endpoint instead:
     *   create → POST   /records  (add-only: other values at the name+type are kept)
     *   update → PATCH  /records  (replaces exactly the value in `content`)
     *   delete → DELETE /zones    with a filter that always carries `content`, so only that value goes
     * Then the zone is re-read until it shows the plan, and nothing else went missing.
     */
    async applyChanges(zone, changes) {
      const before = await listRecords(zone)
      let work = [...before]
      const sameSet = (a: DnsRecord, b: DnsRecord) => a.name === b.name && a.type === b.type
      // A TTL applies to every value of a name+type at Hostinger, so only send it when the record is
      // alone in its set; otherwise the existing TTL is kept and sibling records stay as they were.
      const ttlFor = (r: DnsRecord, except?: DnsRecord) =>
        r.ttl !== undefined &&
        !work.some((w) => sameSet(w, r) && recordKey(w) !== recordKey(r) && w !== except)
          ? { ttl: r.ttl }
          : {}

      const add = (r: DnsRecord) =>
        http(`dns/v1/zones/${zone}/records`, z.unknown(), {
          method: 'POST',
          body: { name: relativeName(r.name, zone), type: r.type, content: toContent(r), ...ttlFor(r) },
        })
      const remove = (r: DnsRecord) =>
        stale(
          http(`dns/v1/zones/${zone}`, z.unknown(), {
            method: 'DELETE',
            body: { filters: [{ name: relativeName(r.name, zone), type: r.type, content: toContent(r) }] },
          }),
          r,
        )

      for (const c of changes) {
        if (c.action === 'create') {
          await add(c.record)
          work.push(normalizeRecord(c.record, zone))
        } else if (c.action === 'delete') {
          await remove(c.record)
          work = work.filter((w) => recordKey(w) !== recordKey(c.record))
        } else if (!sameSet(c.from, c.to)) {
          await remove(c.from)
          work = work.filter((w) => recordKey(w) !== recordKey(c.from))
          await add(c.to)
          work.push(normalizeRecord(c.to, zone))
        } else {
          const from = work.find((w) => recordKey(w) === recordKey(c.from))
          const ttl = ttlFor(c.to, from)
          const content = toContent(c.from)
          const newContent = toContent(c.to)
          // Same value and a TTL we may not send: nothing left to change safely.
          if (content === newContent && !('ttl' in ttl)) continue
          await stale(
            http(`dns/v1/zones/${zone}/records`, z.unknown(), {
              method: 'PATCH',
              body: {
                name: relativeName(c.to.name, zone),
                type: c.to.type,
                content,
                new_content: newContent,
                ...ttl,
              },
            }),
            c.from,
          )
          work = work.map((w) => (recordKey(w) === recordKey(c.from) ? normalizeRecord(c.to, zone) : w))
        }
      }

      await verify(zone, before, changes)
    },

    getNameservers,

    async validateChanges(zone, changes) {
      // Records only take effect while the domain uses Hostinger's nameservers. Domains registered
      // elsewhere aren't in the portfolio (404), so they can't be checked here.
      // ponytail: domains registered elsewhere skip this check; the propagation endpoint could cover them.
      const ns = await getNameservers(zone).catch((e) => {
        if (isNamewireError(e) && e.code === 'ZONE_NOT_FOUND') return []
        throw e
      })
      if (ns.length && !ns.every((n) => HOSTINGER_NS.test(n)))
        throw new NamewireError(
          'VALIDATION',
          `${zone} uses the nameservers ${ns.join(', ')}, not Hostinger's, so records saved at Hostinger would not take effect.`,
          {
            fix:
              "In hPanel open Domains, pick this domain, open DNS / Nameservers and choose Hostinger's nameservers. " +
              'Or run `namewire login` for the provider those nameservers belong to.',
          },
        )

      // The validate endpoint checks records against the current zone, without the plan's earlier deletes
      // and updates. So only creates at names the plan doesn't otherwise touch are sent, or an A → CNAME
      // switch would be refused for a conflict the plan itself removes.
      // ponytail: creates next to a delete/update are only checked by Hostinger at apply time.
      const touched = new Set(
        changes.flatMap((c) =>
          c.action === 'delete' ? [c.record.name] : c.action === 'update' ? [c.from.name, c.to.name] : [],
        ),
      )
      const sets = new Map<
        string,
        { name: string; type: RecordType; ttl?: number; records: { content: string }[] }
      >()
      for (const c of changes) {
        if (c.action !== 'create' || touched.has(c.record.name)) continue
        const r = c.record
        const key = `${r.name}|${r.type}`
        const set = sets.get(key) ?? {
          name: relativeName(r.name, zone),
          type: r.type,
          ...(r.ttl !== undefined && { ttl: r.ttl }),
          records: [],
        }
        set.records.push({ content: toContent(r) })
        sets.set(key, set)
      }
      if (sets.size === 0) return
      // overwrite:false is the safety switch; it defaults to true on Hostinger. This call writes nothing.
      await http(`dns/v1/zones/${zone}/validate`, z.unknown(), {
        method: 'POST',
        body: { overwrite: false, zone: [...sets.values()] },
      })
    },
  }

  /** Re-read until the zone shows the plan; the zone is eventually consistent after a write. */
  async function verify(zone: string, before: LiveRecord[], changes: readonly Change[]) {
    const gone = new Set<string>()
    const present = new Set<string>()
    for (const c of changes) {
      const out = c.action === 'delete' ? c.record : c.action === 'update' ? c.from : undefined
      const into = c.action === 'create' ? c.record : c.action === 'update' ? c.to : undefined
      if (out) gone.add(recordKey(normalizeRecord(out, zone)))
      if (into) {
        const k = recordKey(normalizeRecord(into, zone))
        present.add(k)
        gone.delete(k)
      }
    }
    // Hostinger documents that adding MX or an SPF/DKIM TXT drops its anti-spoofing placeholders.
    const addsMail = changes.some((c) => {
      const r = c.action === 'create' ? c.record : c.action === 'update' ? c.to : undefined
      return r?.type === 'MX' || (r?.type === 'TXT' && /^"?v=(spf1|dkim1)/i.test(r.content))
    })
    const placeholder = (r: DnsRecord) =>
      (r.type === 'MX' && r.content === '') ||
      (r.type === 'TXT' && r.name === zone && /^v=spf1\s+-all$/i.test(r.content)) ||
      (r.type === 'TXT' && r.name === `_dmarc.${zone}`)
    const kept = before.filter(
      (r) => !gone.has(recordKey(r)) && !present.has(recordKey(r)) && !(addsMail && placeholder(r)),
    )

    let problems: string[] = []
    for (let attempt = 0; attempt < 10; attempt++) {
      if (attempt > 0) await sleep(settleMs)
      const keys = new Set((await listRecords(zone)).map(recordKey))
      problems = [
        ...[...present].filter((k) => !keys.has(k)).map((k) => `missing ${k}`),
        ...[...gone].filter((k) => keys.has(k)).map((k) => `still there ${k}`),
        ...kept.filter((r) => !keys.has(recordKey(r))).map((r) => `unexpectedly removed ${recordKey(r)}`),
      ]
      if (problems.length === 0) return
    }
    throw new NamewireError(
      'PROVIDER_ERROR',
      `Hostinger accepted the changes, but the zone doesn't match the plan: ${problems.join('; ')}.`,
      {
        fix: 'Check the DNS zone in hPanel. namewire took a snapshot before applying, so `namewire undo` can put the records back.',
        details: problems,
      },
    )
  }
}

/** A 404 on a value-targeted write means the zone exists (it was just read) but the value is gone. */
async function stale(p: Promise<unknown>, r: DnsRecord) {
  try {
    await p
  } catch (e) {
    if (isNamewireError(e) && e.code === 'ZONE_NOT_FOUND')
      throw new NamewireError(
        'STALE_PLAN',
        `${r.type} ${r.name} "${r.content}" is no longer in the Hostinger zone.`,
        {
          cause: e,
        },
      )
    throw e
  }
}

/** One Hostinger name+type set → core records. Disabled values aren't served, so they're left out. */
export function fromHostinger(set: RRSet, zone: string): LiveRecord[] {
  if (!isRecordType(set.type)) return []
  const type = set.type.toUpperCase() as RecordType
  return set.records.flatMap((v) => {
    if (v.is_disabled) return []
    let content = v.content
    let priority: number | undefined
    // MX is "prio host", SRV "prio weight port target": core keeps the priority apart.
    if (type === 'MX' || type === 'SRV') {
      const m = /^\s*(\d+)\s+(.*)$/.exec(content)
      if (m) {
        priority = Number(m[1])
        content = m[2] as string
      }
    }
    const record = normalizeRecord(
      {
        name: set.name,
        type,
        content,
        ...(set.ttl !== undefined && { ttl: set.ttl }),
        ...(priority !== undefined && { priority }),
      },
      zone,
    )
    // Hostinger has no record IDs; the record's identity stands in so plans can refer to it.
    return [{ ...record, id: recordKey(record) }]
  })
}

/** Core record → the `content` string Hostinger reads and matches on. */
export function toContent(r: DnsRecord): string {
  return r.type === 'MX' || r.type === 'SRV' ? `${r.priority ?? 0} ${r.content}` : r.content
}

export function hostingerError(status: number, body: unknown): NamewireError | undefined {
  const message = `Hostinger said: ${extractMessage(body) ?? `HTTP ${status}`}`
  const err = (code: ConstructorParameters<typeof NamewireError>[0], fix?: string, extra = '') =>
    new NamewireError(code, message + extra, { details: body, ...(fix && { fix }) })
  if (status === 401 || status === 403)
    return err(
      'AUTH_FAILED',
      `Hostinger rejected the API token. Create a new one in hPanel under Account → API (${TOKEN_URL}), then run \`namewire login hostinger\`.`,
    )
  if (status === 404)
    return err(
      'ZONE_NOT_FOUND',
      'Hostinger has no DNS zone for this domain, usually because its DNS is hosted somewhere else. ' +
        'Run `namewire login` for the provider that hosts its DNS, or point the domain at Hostinger in hPanel.',
    )
  if (status === 409)
    return err(
      'CONFLICT',
      'A disabled record shares this name and type, and Hostinger refuses to change the set while it is there. ' +
        'Enable or delete it in hPanel → DNS / Nameservers, then make a new plan.',
    )
  if (status === 422) {
    const errors = (body as { errors?: Record<string, unknown> } | undefined)?.errors ?? {}
    const why = Object.entries(errors)
      .map(([field, v]) => `${field}: ${Array.isArray(v) ? v.join(' ') : String(v)}`)
      .join('; ')
    return err('VALIDATION', undefined, why ? ` (${why})` : '')
  }
  if (status === 429)
    return err(
      'RATE_LIMITED',
      'Hostinger allows about 90 API requests a minute and may briefly block your IP after repeated bursts. Wait a minute and try again.',
    )
  return undefined
}

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve())

export const hostinger = defineProvider({
  id: 'hostinger',
  name: 'Hostinger',
  tokenUrl: TOKEN_URL,
  docsUrl: 'https://developers.hostinger.com/',
  credentials: [{ key: 'token', label: 'API token', secret: true, env: 'HOSTINGER_API_TOKEN' }],
  setupHint:
    "Hostinger tokens can't be limited to DNS: they carry your account's full access. Give the token an expiry date.",
  create: (creds) => {
    if (!creds.token) throw new NamewireError('NOT_CONFIGURED', 'Hostinger needs an API token.')
    return createHostingerProvider({ token: creds.token })
  },
})

export default hostinger
