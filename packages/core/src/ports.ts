/**
 * Ports: the seams between the engine and the outside world. Each one has at least two
 * adapters (a real one and an in-memory one used by tests), so each is a real seam.
 *
 *   Provider  where the domain and its DNS live   (Cloudflare, Porkbun, Spaceship, …)
 *   Target    where the site runs                 (Vercel, Netlify, Fly, a server, …)
 *   Store     lockfile, saved plans, snapshots    (files for the CLI, a DB for the web app)
 *   DnsLookup authoritative DNS queries           (node:dns, or a fake)
 */
import type { Change, Plan, PlanForward } from './domain/plan.ts'
import type { DnsRecord, LiveRecord } from './domain/records.ts'

// ── Provider ──────────────────────────────────────────────────────────────────

export interface ProviderCapabilities {
  register: boolean
  dns: boolean
  nameservers: boolean
  /** Has a validate-only write (Porkbun's `wouldSucceed`, Hostinger's validate endpoint). */
  dryRun: boolean
  /** Flattens a CNAME at the zone apex. */
  apexFlattening: boolean
  /** Supports ALIAS records, so a CNAME at the apex can be written as an ALIAS instead. */
  alias?: boolean
  /** Lowest TTL the provider accepts, in seconds. */
  minTtl: number
}

export interface Domain {
  name: string
  expiresAt?: string
}

export interface Quote {
  name: string
  available: boolean
  premium?: boolean
  price?: { amount: number; currency: string }
}

export interface Provider {
  readonly id: string
  readonly capabilities: ProviderCapabilities
  /** Zones this key can manage. */
  listDomains(): Promise<Domain[]>
  /** Every record in the zone, names as FQDNs, with provider record IDs. */
  listRecords(zone: string): Promise<LiveRecord[]>
  /**
   * Apply changes in the order given. Whole-zone providers must read, merge, write and
   * re-read, and abort without writing if the read fails.
   */
  applyChanges(zone: string, changes: readonly Change[]): Promise<void>
  getNameservers(zone: string): Promise<string[]>
  /** Validate-only write, used while planning. Throws a NamewireError if it would fail. */
  validateChanges?(zone: string, changes: readonly Change[]): Promise<void>
  checkAvailability?(names: readonly string[]): Promise<Quote[]>
  /**
   * Registrar forwarding (GoDaddy): an HTTP redirect for a name, run by the provider. How a root domain
   * reaches a site that needs a CNAME when the provider has neither flattening nor ALIAS.
   * `getForward` is read-only and returns the URL the name forwards to, if any.
   */
  getForward?(fqdn: string): Promise<string | undefined>
  /** Forward `fqdn` to `url` with a 301, replacing any forward it had; `null` removes it. */
  setForward?(zone: string, fqdn: string, url: string | null): Promise<void>
}

// ── Target ────────────────────────────────────────────────────────────────────

export interface Detection {
  target: string
  project: string
  /** 0–1. Below 0.6 the CLI asks the user to confirm. */
  confidence: number
  /** Which file or signal gave it away, shown to the user. */
  reason: string
}

export interface Inspection {
  /** Domain is already attached to this project on the platform. */
  attached: boolean
  /** Exactly the records the platform needs for this domain (CNAME/A plus any verification TXT). */
  records: DnsRecord[]
  /** Set when the domain is attached to a *different* project. namewire never takes it over. */
  ownedBy?: string
  /** Caveats the plan must show, in plain words (e.g. "use a static IP"). */
  warnings?: string[]
}

export type TargetState = 'pending' | 'verifying' | 'live' | 'error'

export interface TargetStatus {
  state: TargetState
  message?: string
}

export interface Target {
  readonly id: string
  readonly name: string
  /** CAA issuer domains the platform's certificates come from, e.g. `letsencrypt.org`. */
  readonly certificateIssuers: readonly string[]
  /**
   * Read-only: is the domain attached, and which records does the platform want?
   * `zone` is the registered name holding the domain, so `domain === zone` means apex.
   */
  inspect(project: string, domain: string, zone: string): Promise<Inspection>
  /** Attach the domain to the project. Only called from apply, after the user said yes. */
  attach(project: string, domain: string): Promise<void>
  /**
   * Remove the domain from the project. Only called from apply, after the user said yes to a
   * plan that shows it (disconnect, or moving to another target). Already gone counts as done.
   * Leave it out when there is nothing to remove (a server).
   */
  detach?(project: string, domain: string): Promise<void>
  /** The platform's own view: certificate issued, domain verified. */
  verify(project: string, domain: string): Promise<TargetStatus>
}

// ── Plugins: how the community adds a provider or target ─────────────────────

export interface CredentialField {
  key: string
  label: string
  secret?: boolean
  /** Not required to connect (e.g. a Vercel team ID). */
  optional?: boolean
  /** Environment variable that can supply this value, e.g. `CLOUDFLARE_API_TOKEN`. */
  env?: string
}

interface PluginBase {
  id: string
  name: string
  /** Deep link to the exact page where the user creates a key. */
  tokenUrl?: string
  /** The narrowest permissions to tick on that page, shown to the user. */
  scopes?: string[]
  docsUrl?: string
  credentials: CredentialField[]
  /** One extra line shown during login, e.g. Porkbun's per-domain API opt-in. */
  setupHint?: string
}

export type Credentials = Record<string, string>

export interface ProviderPlugin extends PluginBase {
  kind: 'provider'
  create(credentials: Credentials): Provider
}

export interface TargetPlugin extends PluginBase {
  kind: 'target'
  /** Look for this platform's files in a repo. No credentials needed. */
  detect?(dir: string): Promise<Detection | null>
  create(credentials: Credentials): Target
}

export type Plugin = ProviderPlugin | TargetPlugin

export const defineProvider = (p: Omit<ProviderPlugin, 'kind'>): ProviderPlugin => ({
  ...p,
  kind: 'provider',
})
export const defineTarget = (p: Omit<TargetPlugin, 'kind'>): TargetPlugin => ({ ...p, kind: 'target' })

// ── Store ─────────────────────────────────────────────────────────────────────

/** One managed domain in `namewire.lock`: exactly which records namewire owns. */
export interface LockEntry {
  domain: string
  zone: string
  provider: string
  target?: { id: string; project: string }
  records: LiveRecord[]
  /** A name namewire forwards to this domain (the root, when this is www). Disconnect removes it. */
  forward?: string
  updatedAt: string
}

export interface Snapshot {
  id: string
  zone: string
  takenAt: string
  records: LiveRecord[]
  /** The forward a plan changed, as it was before. */
  forward?: PlanForward
}

export interface Store {
  getLock(domain: string): Promise<LockEntry | undefined>
  listLocks(): Promise<LockEntry[]>
  putLock(entry: LockEntry): Promise<void>
  deleteLock(domain: string): Promise<void>
  savePlan(plan: Plan): Promise<void>
  getPlan(id: string): Promise<Plan | undefined>
  saveSnapshot(snapshot: Snapshot): Promise<void>
  /** Newest first. */
  listSnapshots(zone: string): Promise<Snapshot[]>
}

// ── DNS lookups ───────────────────────────────────────────────────────────────

export interface CaaRecord {
  tag: 'issue' | 'issuewild' | 'iodef' | string
  value: string
}

export interface DnsLookup {
  /** IP addresses of the zone's authoritative nameservers. */
  authoritativeServers(zone: string): Promise<string[]>
  /** Values for name/type, asked of `servers` directly (no cached resolver) when given. */
  query(name: string, type: DnsRecord['type'], servers?: readonly string[]): Promise<string[]>
  caa(name: string): Promise<CaaRecord[]>
}
