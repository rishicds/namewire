/**
 * The record model. Every provider and target speaks this shape; adapters map to and
 * from their own formats at the edge. Names are always lower-case FQDNs without the
 * trailing dot, so two records can be compared with plain string equality.
 */

export const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'ALIAS', 'TXT', 'MX', 'CAA', 'NS', 'SRV'] as const
export type RecordType = (typeof RECORD_TYPES)[number]

export interface DnsRecord {
  /** Lower-case FQDN, no trailing dot: `app.shop.com`. */
  name: string
  type: RecordType
  content: string
  ttl?: number
  priority?: number
  /** Cloudflare's orange cloud. Ignored by providers that don't proxy. */
  proxied?: boolean
}

/** A record as it exists at a provider, carrying the provider's own record ID. */
export interface LiveRecord extends DnsRecord {
  id?: string
}

/** Record types that decide where a name points. A connected name owns all of these. */
export const POINTING_TYPES: ReadonlySet<RecordType> = new Set(['A', 'AAAA', 'CNAME', 'ALIAS'])

export function isRecordType(value: string): value is RecordType {
  return (RECORD_TYPES as readonly string[]).includes(value.toUpperCase())
}

const stripDot = (s: string) => s.trim().toLowerCase().replace(/\.$/, '')

/**
 * Turn any name a human or provider might write into an FQDN inside `zone`:
 * `@`, `''` and the zone itself → `zone`; `app` → `app.zone`; `app.zone.` → `app.zone`.
 */
export function fqdn(name: string, zone: string): string {
  const z = stripDot(zone)
  const n = stripDot(name)
  if (n === '' || n === '@' || n === z) return z
  if (n.endsWith(`.${z}`)) return n
  return `${n}.${z}`
}

/** The inverse of {@link fqdn}: `app.shop.com` in `shop.com` → `app`, the apex → `@`. */
export function relativeName(name: string, zone: string): string {
  const n = stripDot(name)
  const z = stripDot(zone)
  if (n === z) return '@'
  return n.endsWith(`.${z}`) ? n.slice(0, -(z.length + 1)) : n
}

export const isApex = (name: string, zone: string) => stripDot(name) === stripDot(zone)

const HOSTNAME_CONTENT: ReadonlySet<RecordType> = new Set(['CNAME', 'ALIAS', 'NS', 'MX', 'SRV'])

/** Canonical form, so equal records compare equal across providers. */
export function normalizeRecord<R extends DnsRecord>(record: R, zone: string): R {
  const type = record.type.toUpperCase() as RecordType
  let content = record.content.trim()
  if (HOSTNAME_CONTENT.has(type)) content = stripDot(content)
  if (type === 'TXT') content = unquoteTxt(content)
  if (type === 'AAAA') content = content.toLowerCase()
  return { ...record, name: fqdn(record.name, zone), type, content }
}

/** `"v=spf1" "include:x"` → `v=spf1include:x`; providers differ on quoting, the value doesn't. */
function unquoteTxt(content: string): string {
  if (!(content.startsWith('"') && content.endsWith('"'))) return content
  const parts = content.match(/"((?:[^"\\]|\\.)*)"/g) ?? []
  return parts.map((p) => p.slice(1, -1).replace(/\\"/g, '"')).join('')
}

/** Identity of a record for diffing: TTL and provider IDs don't make two records different. */
export const recordKey = (r: DnsRecord) => `${r.name}|${r.type}|${r.content}`

/** Pick the zone (from the ones a provider manages) that contains `domain`: the longest suffix wins. */
export function zoneFor(domain: string, zones: readonly string[]): string | undefined {
  const d = stripDot(domain)
  return zones
    .map(stripDot)
    .filter((z) => d === z || d.endsWith(`.${z}`))
    .sort((a, b) => b.length - a.length)[0]
}
