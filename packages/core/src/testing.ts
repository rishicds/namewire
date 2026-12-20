/**
 * Test doubles for the engine's ports, plus the contract every Provider adapter must
 * pass. Plugin authors: run `runProviderContract` against your adapter (with a real
 * throwaway zone, or a recorded-fetch fake) before opening a PR.
 */
import { NamewireError } from './domain/errors.ts'
import type { Change } from './domain/plan.ts'
import { type DnsRecord, type LiveRecord, normalizeRecord, recordKey } from './domain/records.ts'
import type {
  CaaRecord,
  DnsLookup,
  Inspection,
  Provider,
  ProviderCapabilities,
  Target,
  TargetStatus,
} from './ports.ts'

export { memoryStore } from './adapters/memory-store.ts'

const CAPS: ProviderCapabilities = {
  register: false,
  dns: true,
  nameservers: false,
  dryRun: false,
  apexFlattening: true,
  minTtl: 60,
}

/** A Provider adapter backed by a Map. Inspect or mutate `zones` from tests. */
export function memoryProvider(
  zones: Record<string, DnsRecord[]>,
  opts: {
    id?: string
    capabilities?: Partial<ProviderCapabilities>
    /** Give it registrar forwarding, like GoDaddy. `forwards` seeds it: name → URL. */
    forwarding?: boolean
    forwards?: Record<string, string>
  } = {},
) {
  let seq = 0
  const state = new Map<string, LiveRecord[]>(
    Object.entries(zones).map(([zone, records]) => [
      zone,
      records.map((r) => ({ ...normalizeRecord(r, zone), id: `r${++seq}` })),
    ]),
  )
  const zoneRecords = (zone: string) => {
    const records = state.get(zone)
    if (!records) throw new NamewireError('ZONE_NOT_FOUND', `Zone ${zone} not found.`)
    return records
  }
  const provider: Provider & { zones: typeof state; calls: Change[][]; forwards: Map<string, string> } = {
    id: opts.id ?? 'memory',
    capabilities: { ...CAPS, ...opts.capabilities },
    zones: state,
    calls: [],
    forwards: new Map(Object.entries(opts.forwards ?? {})),
    listDomains: async () => [...state.keys()].map((name) => ({ name })),
    listRecords: async (zone) => structuredClone(zoneRecords(zone)),
    getNameservers: async () => ['ns1.memory.test', 'ns2.memory.test'],
    async applyChanges(zone, changes) {
      provider.calls.push([...changes])
      let records = zoneRecords(zone)
      for (const c of changes) {
        if (c.action === 'delete')
          records = records.filter((r) => r.id !== c.record.id && recordKey(r) !== recordKey(c.record))
        if (c.action === 'update')
          records = records.map((r) => (r.id === c.from.id ? { ...c.to, id: r.id } : r))
        if (c.action === 'create') records = [...records, { ...c.record, id: `r${++seq}` }]
      }
      state.set(zone, records)
    },
  }
  if (opts.forwarding) {
    provider.getForward = async (fqdn) => provider.forwards.get(fqdn)
    provider.setForward = async (_zone, fqdn, url) => {
      if (url) provider.forwards.set(fqdn, url)
      else provider.forwards.delete(fqdn)
    }
  }
  return provider
}

/** A Target adapter with a fixed set of required records. */
export function fakeTarget(opts: {
  id?: string
  name?: string
  records: (domain: string) => DnsRecord[]
  attached?: boolean
  ownedBy?: string
  /** Extra records that only appear after attach (like Vercel's verification TXT). */
  afterAttach?: (domain: string) => DnsRecord[]
  status?: TargetStatus
  issuers?: string[]
  /** Shown in the plan, like the server target's static-IP warning. */
  warnings?: string[]
  /** `false` leaves `detach` out, like a target with nothing to remove (a server). */
  detach?: boolean
  /** Thrown by `detach`, to test a platform that refuses to let go. */
  detachError?: unknown
}) {
  let attached = opts.attached ?? false
  const target: Target & { attachCalls: string[]; detachCalls: string[] } = {
    id: opts.id ?? 'fake',
    name: opts.name ?? 'Fake',
    certificateIssuers: opts.issuers ?? ['letsencrypt.org'],
    attachCalls: [],
    detachCalls: [],
    async inspect(_project, domain): Promise<Inspection> {
      return {
        attached,
        ownedBy: opts.ownedBy,
        records: [...opts.records(domain), ...(attached ? (opts.afterAttach?.(domain) ?? []) : [])],
        ...(opts.warnings && { warnings: opts.warnings }),
      }
    },
    async attach(_project, domain) {
      target.attachCalls.push(domain)
      attached = true
    },
    verify: async () => opts.status ?? { state: 'live' },
  }
  if (opts.detach !== false) {
    target.detach = async (_project, domain) => {
      target.detachCalls.push(domain)
      if (opts.detachError) throw opts.detachError
      attached = false
    }
  }
  return target
}

/** DnsLookup fake: answers from a provider's state, so "authoritative" checks see writes instantly. */
export function fakeDns(
  source: { zones: Map<string, LiveRecord[]> },
  caa: Record<string, CaaRecord[]> = {},
): DnsLookup {
  return {
    authoritativeServers: async () => ['192.0.2.53'],
    query: async (name, type) =>
      [...source.zones.values()]
        .flat()
        .filter((r) => r.name === name && (r.type === type || (type === 'A' && r.type === 'ALIAS')))
        .map((r) => r.content),
    caa: async (name) => caa[name] ?? [],
  }
}

/**
 * The contract every Provider adapter passes: list, create, update, delete round-trip
 * through the core record model. Throws on the first failure. Leaves the zone as found.
 */
export async function runProviderContract(provider: Provider, zone: string): Promise<void> {
  const label = `_namewire-contract-${Date.now().toString(36)}`
  const name = `${label}.${zone}`
  const assert = (ok: boolean, msg: string) => {
    if (!ok) throw new Error(`[${provider.id} contract] ${msg}`)
  }
  const find = async (content: string) =>
    (await provider.listRecords(zone))
      .map((r) => normalizeRecord(r, zone))
      .find((r) => r.name === name && r.content === content)

  assert(
    (await provider.listDomains()).some((d) => d.name === zone),
    `listDomains does not include ${zone}`,
  )
  const create: DnsRecord = {
    name,
    type: 'TXT',
    content: 'namewire-contract-1',
    ttl: Math.max(300, provider.capabilities.minTtl),
  }
  await provider.applyChanges(zone, [{ action: 'create', record: create }])
  const created = await find('namewire-contract-1')
  assert(!!created?.id, 'created record not listed with an id')

  const to = { ...create, content: 'namewire-contract-2' }
  await provider.applyChanges(zone, [{ action: 'update', from: created as LiveRecord, to }])
  const updated = await find('namewire-contract-2')
  assert(!!updated, 'updated record not listed')
  assert(!(await find('namewire-contract-1')), 'old content still present after update')

  await provider.applyChanges(zone, [{ action: 'delete', record: updated as LiveRecord }])
  assert(!(await find('namewire-contract-2')), 'record still present after delete')
}
