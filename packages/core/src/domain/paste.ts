import { type DnsRecord, fqdn, isRecordType, type RecordType } from './records.ts'

/**
 * Paste-records mode: site builders without a domain API (Lovable, Bolt, Framer…) show
 * the records to add in their own UI. The user pastes whatever they copied, in any of
 * the shapes builders use, and this turns it into records:
 *
 * - zone-file lines:        `www 3600 IN CNAME shop.lovable.app.`
 * - copied tables / rows:   `A	@	185.158.133.1	Auto`  or  `@ | A | 185.158.133.1`
 * - labelled blocks:        `Type: A` / `Name: @` / `Value: 185.158.133.1`
 *
 * Names are resolved against `zone`. Header rows and noise lines are skipped.
 */
export function parsePastedRecords(text: string, zone: string): DnsRecord[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const labelled = lines.filter((l) => LABEL.test(l)).length >= 2
  const records = labelled ? parseLabelled(lines, zone) : lines.flatMap((l) => parseRow(l, zone) ?? [])
  return dedupe(records)
}

const LABEL =
  /^(record\s*type|type|name|host(?:name)?|value|points?\s*to|target|data|content|answer|ttl|priority)\s*[:=]/i

function parseLabelled(lines: string[], zone: string): DnsRecord[] {
  const out: DnsRecord[] = []
  let cur: { type?: RecordType; name?: string; content?: string; priority?: number } = {}
  const flush = () => {
    if (cur.type && cur.content) out.push(build(cur.type, cur.name ?? '@', cur.content, zone, cur.priority))
    cur = {}
  }
  for (const line of lines) {
    const m = line.match(LABEL)
    if (!m) continue
    const label = (m[1] ?? '').toLowerCase().replace(/\s+/g, ' ')
    const value = line.slice(m[0].length).trim()
    if (label === 'type' || label === 'record type') {
      if (cur.type) flush()
      if (isRecordType(value)) cur.type = value.toUpperCase() as RecordType
    } else if (label.startsWith('name') || label.startsWith('host')) {
      if (cur.name !== undefined && cur.content) flush()
      cur.name = value
    } else if (label === 'priority') {
      cur.priority = Number(value) || undefined
    } else if (label !== 'ttl') {
      cur.content = value
    }
  }
  flush()
  return out
}

function parseRow(line: string, zone: string): DnsRecord | undefined {
  const tokens = tokenize(line)
  const t = tokens.findIndex((tok) => isRecordType(tok) && tok === tok.toUpperCase())
  if (t === -1) return undefined
  const type = (tokens[t] as string).toUpperCase() as RecordType
  // `TYPE NAME VALUE…` when the type comes first, otherwise `NAME [ttl] [IN] TYPE VALUE…`.
  const name = t === 0 ? tokens[1] : tokens[0]
  let rest = t === 0 ? tokens.slice(2) : tokens.slice(t + 1)
  if (!name || rest.length === 0) return undefined
  if (isHeader(name) || rest.every(isHeader)) return undefined

  let priority: number | undefined
  if ((type === 'MX' || type === 'SRV') && rest.length > 1 && /^\d+$/.test(rest[0] as string)) {
    priority = Number(rest[0])
    rest = rest.slice(1)
  }
  // Trailing TTL columns copied from tables: "Auto", "3600", "1 hour".
  while (rest.length > 1 && isTtl(rest[rest.length - 1] as string)) rest = rest.slice(0, -1)
  return build(type, name, rest.join(' '), zone, priority)
}

const HEADERS = new Set([
  'type',
  'name',
  'host',
  'value',
  'content',
  'data',
  'ttl',
  'points to',
  'target',
  'record',
])
const isHeader = (s: string) => HEADERS.has(s.toLowerCase())
const isTtl = (s: string) => /^(\d+|auto(matic)?|default|\d+\s*(s|m|h|min|hour|hours))$/i.test(s)

/** Split on tabs or pipes when present (copied tables), else whitespace. Quoted strings stay whole. */
function tokenize(line: string): string[] {
  const cleaned = line.replace(/^\|/, '').replace(/\|$/, '')
  if (/[\t|]/.test(cleaned)) {
    return cleaned
      .split(/\t|\|/)
      .map((s) => s.trim())
      .filter((s) => s && s.toUpperCase() !== 'IN')
  }
  return (cleaned.match(/"(?:[^"\\]|\\.)*"|\S+/g) ?? []).filter((s) => s.toUpperCase() !== 'IN')
}

function build(type: RecordType, name: string, content: string, zone: string, priority?: number): DnsRecord {
  const value = type === 'TXT' ? content.replace(/^"|"$/g, '') : content.replace(/\.$/, '').toLowerCase()
  const record: DnsRecord = { name: fqdn(name, zone), type, content: type === 'TXT' ? value : value.trim() }
  if (priority !== undefined) record.priority = priority
  return record
}

function dedupe(records: DnsRecord[]): DnsRecord[] {
  const seen = new Set<string>()
  return records.filter((r) => {
    const k = `${r.name}|${r.type}|${r.content}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}
