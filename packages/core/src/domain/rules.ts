import { DomainkitError } from './errors.ts'
import { type DnsRecord, isApex, type LiveRecord, POINTING_TYPES } from './records.ts'

export interface RuleContext {
  zone: string
  /** Provider flattens a CNAME at the apex (Cloudflare does). */
  apexFlattening: boolean
  /** Provider supports ALIAS: an apex CNAME is rewritten to one instead of rejected. */
  alias?: boolean
  minTtl: number
}

/**
 * DNS rules every plan must pass before it is shown. Throws on a hard rule; returns the
 * (possibly adjusted) records plus plain-words warnings for soft ones.
 */
export function validateRecords(
  requested: readonly DnsRecord[],
  live: readonly LiveRecord[],
  ctx: RuleContext,
): { records: DnsRecord[]; warnings: string[] } {
  const warnings: string[] = []
  const apexCname = (r: DnsRecord) => r.type === 'CNAME' && isApex(r.name, ctx.zone) && !ctx.apexFlattening
  const desired = ctx.alias
    ? requested.map((r): DnsRecord => (apexCname(r) ? { ...r, type: 'ALIAS' } : r))
    : requested

  for (const r of desired) {
    if (apexCname(r)) {
      throw new DomainkitError(
        'VALIDATION',
        `${r.name} is the root of the domain and can't use a CNAME here.`,
        {
          fix: `Use www.${ctx.zone} instead and redirect the root to it, or move DNS to a host that supports CNAME flattening (Cloudflare does).`,
        },
      )
    }
  }

  const cnames = desired.filter((r) => r.type === 'CNAME')
  for (const c of cnames) {
    if (cnames.filter((o) => o.name === c.name).length > 1) {
      throw new DomainkitError('VALIDATION', `${c.name} can only have one CNAME.`)
    }
    // A CNAME can't share its name with anything. Pointing records get replaced by the
    // diff; anything else (MX, TXT someone added by hand) is a real conflict.
    const blockers = [...desired, ...live].filter(
      (o) => o.name === c.name && o.type !== 'CNAME' && !POINTING_TYPES.has(o.type),
    )
    if (blockers.length > 0 && !isApex(c.name, ctx.zone)) {
      throw new DomainkitError(
        'CONFLICT',
        `${c.name} already has ${blockers.map((b) => b.type).join(', ')} records, so it can't also be a CNAME.`,
        {
          fix: 'Pick another subdomain, or remove those records first if you no longer need them.',
          details: blockers,
        },
      )
    }
  }

  const records = desired.map((r) => {
    if (r.ttl !== undefined && r.ttl < ctx.minTtl) {
      warnings.push(`TTL for ${r.name} raised to ${ctx.minTtl}s, the provider's minimum.`)
      return { ...r, ttl: ctx.minTtl }
    }
    return r
  })

  return { records, warnings }
}
