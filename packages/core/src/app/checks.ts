import { NamewireError } from '../domain/errors.ts'
import type { DnsRecord } from '../domain/records.ts'
import type { DnsLookup } from '../ports.ts'

/**
 * Live checks against the real internet. Each takes its I/O as an argument so tests
 * pass fakes and the kit passes real adapters.
 */

/**
 * Before apply: if CAA records exist and don't allow the platform's certificate issuer,
 * stop and say which record to add. Walks from the name up to the zone; the first name
 * with CAA records is the one that applies (RFC 8659).
 */
export async function checkCaa(dns: DnsLookup, name: string, zone: string, issuers: readonly string[]) {
  if (issuers.length === 0) return
  const labels = name.split('.')
  for (let i = 0; i < labels.length; i++) {
    const candidate = labels.slice(i).join('.')
    const records = (await dns.caa(candidate)).filter((r) => r.tag === 'issue')
    if (records.length > 0) {
      const allowed = records.some((r) => issuers.some((iss) => r.value.split(';')[0]?.trim() === iss))
      if (!allowed) {
        throw new NamewireError(
          'CAA_BLOCKED',
          `${candidate} only allows certificates from ${records.map((r) => r.value).join(', ')}.`,
          {
            fix: `Add this record at your DNS host, then run the command again:  ${candidate} CAA 0 issue "${issuers[0]}"`,
          },
        )
      }
      return
    }
    if (candidate === zone) return
  }
}

/** Ask the zone's own nameservers (never a cached resolver) whether each record answers. */
export async function recordsAnswer(
  dns: DnsLookup,
  zone: string,
  records: readonly DnsRecord[],
): Promise<boolean> {
  const servers = await dns.authoritativeServers(zone)
  for (const r of records) {
    // Proxied records answer with the proxy's IPs, so only check that the name resolves.
    const type = r.proxied ? 'A' : r.type === 'ALIAS' ? 'A' : r.type
    const answers = (await dns.query(r.name, type, servers)).map((a) => a.toLowerCase().replace(/\.$/, ''))
    if (answers.length === 0) return false
    if (!r.proxied && r.type !== 'ALIAS' && !answers.includes(r.content.toLowerCase())) return false
  }
  return true
}

/** HTTPS answers with a valid certificate and a non-error status. */
export async function httpsAnswers(fetchFn: typeof fetch, domain: string): Promise<boolean> {
  try {
    const res = await fetchFn(`https://${domain}/`, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    })
    return res.status < 400
  } catch {
    return false
  }
}

export interface RdapInfo {
  registrar?: string
  expiresAt?: string
  nameservers: string[]
}

/**
 * Registry data via RDAP (the JSON successor to WHOIS). `null` means the registry has
 * no record: the name is very likely available to register.
 */
export async function rdapLookup(
  domain: string,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<RdapInfo | null> {
  const res = await fetchFn(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
    // rdap.org rejects requests without a User-Agent (Node's fetch sends none).
    headers: { accept: 'application/rdap+json', 'user-agent': 'namewire' },
    signal: AbortSignal.timeout(10_000),
  })
  if (res.status === 404) return null
  if (!res.ok) throw new NamewireError('NETWORK', `RDAP lookup for ${domain} failed (HTTP ${res.status}).`)
  const body = (await res.json()) as {
    events?: { eventAction: string; eventDate: string }[]
    nameservers?: { ldhName: string }[]
    entities?: { roles?: string[]; vcardArray?: [string, [string, unknown, string, string][]] }[]
  }
  const registrar = body.entities
    ?.find((e) => e.roles?.includes('registrar'))
    ?.vcardArray?.[1]?.find((f) => f[0] === 'fn')?.[3]
  return {
    registrar,
    expiresAt: body.events?.find((e) => e.eventAction === 'expiration')?.eventDate,
    nameservers: (body.nameservers ?? []).map((n) => n.ldhName.toLowerCase()),
  }
}
