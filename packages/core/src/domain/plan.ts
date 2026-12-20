import { type DnsRecord, type LiveRecord, POINTING_TYPES, recordKey, relativeName } from './records.ts'

export type Change =
  | { action: 'create'; record: DnsRecord }
  | { action: 'update'; from: LiveRecord; to: DnsRecord }
  | { action: 'delete'; record: LiveRecord }

export type PlanKind = 'connect' | 'disconnect' | 'restore'

export interface PlanTarget {
  id: string
  /** Display name, e.g. "Vercel". */
  name: string
  project: string
  /** True when apply must attach the domain on the platform first. */
  attach: boolean
}

/** A registrar forward the plan sets (`to` a URL) or removes (`to: null`). */
export interface PlanForward {
  from: string
  to: string | null
}

/** The project a domain leaves: the target it was attached to before this plan. */
export interface PlanDetach {
  id: string
  /** Display name, e.g. "Vercel". */
  name: string
  project: string
}

/**
 * A plan is the only thing that can change DNS. It is shown to the user, saved, and
 * applied by ID. `liveHash` pins the live records it was built from: if they change
 * before apply, the plan is stale and refused.
 */
export interface Plan {
  version: 1
  id: string
  kind: PlanKind
  createdAt: string
  domain: string
  zone: string
  provider: string
  target?: PlanTarget
  /**
   * Apply removes the domain from this old project last: after the DNS change for a
   * disconnect, and only once the new site is live for a move.
   */
  detach?: PlanDetach
  /**
   * Set after the DNS changes, so the name it forwards to already works; removed before them, because
   * the provider locks the forwarded name's own records while the forward is on.
   */
  forward?: PlanForward
  /** Ordered: deletes, then updates, then creates (so a CNAME can replace an A record). */
  changes: Change[]
  /** Records that are already correct and will be adopted into the lockfile untouched. */
  adopted: LiveRecord[]
  /** The record names this plan reads and writes; the stale check hashes only these. */
  scope: string[]
  liveHash: string
  warnings: string[]
}

export interface DiffInput {
  desired: readonly DnsRecord[]
  live: readonly LiveRecord[]
  /** Records namewire already manages for this domain (from the lockfile). */
  managed: readonly DnsRecord[]
}

export interface DiffResult {
  changes: Change[]
  adopted: LiveRecord[]
  /** Live records this plan replaces even though namewire did not create them. */
  takeovers: LiveRecord[]
}

/**
 * Compare desired records against live ones and list the changes.
 *
 * Ownership rules (the PRD's safety model):
 * - A record that already matches is adopted, never rewritten.
 * - At a name being connected, every pointing record (A/AAAA/CNAME/ALIAS) is ours to
 *   replace: that is what "connect this name" means. Replacing one we didn't create is
 *   reported as a takeover so the plan can say so.
 * - Any other record (MX, TXT, other names) is only touched if it is in the lockfile.
 */
export function diffRecords({ desired, live, managed }: DiffInput): DiffResult {
  const managedKeys = new Set(managed.map(recordKey))
  const desiredKeys = new Set(desired.map(recordKey))
  const changes: Change[] = []
  const adopted: LiveRecord[] = []
  const takeovers: LiveRecord[] = []

  const groups = groupBy(desired, (r) => `${r.name}|${r.type}`)
  const pointingNames = new Set(desired.filter((r) => POINTING_TYPES.has(r.type)).map((r) => r.name))

  for (const group of groups.values()) {
    const { name, type } = group[0] as DnsRecord
    const liveSame = live.filter((r) => r.name === name && r.type === type)
    const owned = (r: LiveRecord) => POINTING_TYPES.has(type) || managedKeys.has(recordKey(r))

    const missing = group.filter((d) => !liveSame.some((l) => recordKey(l) === recordKey(d)))
    adopted.push(...liveSame.filter((l) => desiredKeys.has(recordKey(l))))
    const replaceable = liveSame.filter((l) => !desiredKeys.has(recordKey(l)) && owned(l))

    for (const [i, record] of missing.entries()) {
      const from = replaceable[i]
      changes.push(from ? { action: 'update', from, to: record } : { action: 'create', record })
    }
    for (const extra of replaceable.slice(missing.length)) changes.push({ action: 'delete', record: extra })
  }

  // A name switching type (A → CNAME): the old pointing records go.
  for (const r of live) {
    if (!pointingNames.has(r.name) || !POINTING_TYPES.has(r.type)) continue
    if (desired.some((d) => d.name === r.name && d.type === r.type)) continue
    changes.push({ action: 'delete', record: r })
  }

  for (const c of changes) {
    const touched = c.action === 'update' ? c.from : c.action === 'delete' ? c.record : undefined
    if (touched && !managedKeys.has(recordKey(touched))) takeovers.push(touched)
  }

  return { changes: orderChanges(changes), adopted, takeovers }
}

/** Remove exactly the managed records that still exist live. Nothing else. */
export function diffRemoval(managed: readonly DnsRecord[], live: readonly LiveRecord[]): Change[] {
  const keys = new Set(managed.map(recordKey))
  return live.filter((r) => keys.has(recordKey(r))).map((record) => ({ action: 'delete', record }))
}

/** Turn live records back into a snapshot's records, touching only the given names. */
export function diffRestore(
  snapshot: readonly LiveRecord[],
  live: readonly LiveRecord[],
  names: readonly string[],
) {
  const inScope = (r: DnsRecord) => names.includes(r.name)
  const want = new Set(snapshot.filter(inScope).map(recordKey))
  const have = new Set(live.filter(inScope).map(recordKey))
  const changes: Change[] = [
    ...live
      .filter((r) => inScope(r) && !want.has(recordKey(r)))
      .map((record) => ({ action: 'delete' as const, record })),
    ...snapshot
      .filter((r) => inScope(r) && !have.has(recordKey(r)))
      .map(({ id: _, ...record }) => ({ action: 'create' as const, record })),
  ]
  return orderChanges(changes)
}

const ORDER = { delete: 0, update: 1, create: 2 } as const
const orderChanges = (changes: Change[]) => [...changes].sort((a, b) => ORDER[a.action] - ORDER[b.action])

function groupBy<T>(items: readonly T[], key: (t: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item])
  return map
}

/** SHA-256 of the records at the given names. Order-independent, TTL-independent. Works in Node and browsers. */
export async function hashRecords(records: readonly DnsRecord[], names: readonly string[]): Promise<string> {
  const lines = records
    .filter((r) => names.includes(r.name))
    .map(recordKey)
    .sort()
    .join('\n')
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(lines))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const planScope = (changes: readonly Change[], extra: readonly DnsRecord[] = []) =>
  [
    ...new Set([
      ...extra.map((r) => r.name),
      ...changes.map((c) =>
        c.action === 'create' ? c.record.name : c.action === 'update' ? c.to.name : c.record.name,
      ),
    ]),
  ].sort()

// ── Rendering: shared by every surface so the CLI, MCP and web app say the same thing ──

const show = (r: DnsRecord) => `${r.type} ${r.name} → ${r.content}`

/** Terraform-style line: `+ CNAME app.shop.com → cname.vercel-dns.com`. */
export function formatChange(change: Change): string {
  switch (change.action) {
    case 'create':
      return `+ ${show(change.record)}`
    case 'delete':
      return `- ${show(change.record)}`
    case 'update':
      return `~ ${change.to.type} ${change.to.name}: ${change.from.content} → ${change.to.content}`
  }
}

export interface PlanSummary {
  /** One sentence in outcome words, no DNS jargon: "Point shop.com at your Vercel site." */
  headline: string
  /** Reassurance or caveats, still in plain words. */
  notes: string[]
  /** `create 1 · update 0 · delete 0` */
  counts: string
}

export function describePlan(plan: Plan): PlanSummary {
  const n = (a: Change['action']) => plan.changes.filter((c) => c.action === a).length
  const counts = `create ${n('create')} · update ${n('update')} · delete ${n('delete')}`
  const site = !plan.target
    ? 'your site'
    : plan.target.id === 'server'
      ? 'your server'
      : `your ${plan.target.name} site`
  const notes: string[] = []
  const detach = plan.detach
  const fwd = plan.forward
  const forwardNote = fwd
    ? fwd.to
      ? `Forwards ${fwd.from} to ${new URL(fwd.to).host}.`
      : `Stops forwarding ${fwd.from}.`
    : undefined

  if (plan.kind === 'disconnect') {
    const from = detach ? `your ${detach.name} site` : site
    return {
      headline: plan.changes.length
        ? `Stop pointing ${plan.domain} at ${from}.`
        : detach
          ? `Detach ${plan.domain} from your ${detach.name} project.`
          : `Nothing to remove for ${plan.domain}.`,
      notes: [
        'Only records namewire created are removed. Everything else stays.',
        ...(forwardNote ? [forwardNote] : []),
        ...(detach ? [`Detaches ${plan.domain} from ${detach.project} on ${detach.name} after that.`] : []),
      ],
      counts,
    }
  }
  if (plan.kind === 'restore') {
    return {
      headline: `Put ${plan.domain} back the way it was.`,
      notes: ['Restores the saved snapshot.', ...(forwardNote ? [forwardNote] : [])],
      counts,
    }
  }

  if (plan.changes.length === 0 && !plan.target?.attach && !detach && !fwd) {
    return {
      headline: `No changes. Adopting ${plan.domain}.`,
      notes: ['It is already set up correctly.'],
      counts,
    }
  }
  if (plan.target?.attach) notes.push(`Adds ${plan.domain} to ${plan.target.project} on ${plan.target.name}.`)
  if (forwardNote) notes.push(forwardNote)
  if (detach)
    notes.push(`Detaches ${plan.domain} from ${detach.project} on ${detach.name} once the new site is live.`)
  notes.push(
    plan.warnings.length ? 'Read the notes below before you say yes.' : 'Nothing else on the domain changes.',
  )
  return { headline: `Point ${plan.domain} at ${site}.`, notes, counts }
}

/** The CLI/MCP plan line for a forward. */
export const formatForward = (f: PlanForward) =>
  f.to ? `» forward ${f.from} → ${f.to} (301)` : `» stop forwarding ${f.from}`

/** Plain-words description of a record for "Show details" in the web app. */
export function explainRecord(r: DnsRecord, zone: string): string {
  const where = relativeName(r.name, zone) === '@' ? zone : r.name
  switch (r.type) {
    case 'A':
    case 'AAAA':
      return `${where} points at the server ${r.content}`
    case 'CNAME':
    case 'ALIAS':
      return `${where} points at ${r.content}`
    case 'TXT':
      return `${where} carries a proof-of-ownership note`
    case 'CAA':
      return `${where} allows certificates from ${r.content}`
    default:
      return show(r)
  }
}
