import { NamewireError, toNamewireError } from '../domain/errors.ts'
import {
  type Change,
  diffRecords,
  diffRemoval,
  diffRestore,
  hashRecords,
  type Plan,
  type PlanDetach,
  type PlanForward,
  type PlanKind,
  type PlanTarget,
  planScope,
} from '../domain/plan.ts'
import {
  type DnsRecord,
  isApex,
  type LiveRecord,
  normalizeRecord,
  recordKey,
  zoneFor,
} from '../domain/records.ts'
import { validateRecords } from '../domain/rules.ts'
import type {
  DnsLookup,
  LockEntry,
  Provider,
  Quote,
  Snapshot,
  Store,
  Target,
  TargetStatus,
} from '../ports.ts'
import { checkCaa, httpsAnswers, rdapLookup, recordsAnswer } from './checks.ts'

export interface KitDeps {
  /** Providers the user has credentials for. The kit finds which one manages each domain. */
  providers: readonly Provider[]
  /** Targets by id, e.g. `{ vercel, netlify }`. */
  targets?: Readonly<Record<string, Target>>
  store: Store
  /** Needed for verify, status and the CAA check. Without it those checks are skipped. */
  dns?: DnsLookup
  fetch?: typeof fetch
  now?: () => Date
  sleep?: (ms: number) => Promise<void>
}

export interface PlanRequest {
  domain: string
  /** Where the site runs. Records come from the platform. */
  target?: { id: string; project: string }
  /** Records to point the domain with, when there is no target API (paste-records mode, raw server). */
  records?: readonly DnsRecord[]
  /** Force a provider instead of searching every connected account. */
  provider?: string
}

export interface ApplyOutcome {
  plan: Plan
  snapshotId: string
  /**
   * Some platforms only reveal a verification record after the domain is attached.
   * When that happens apply stops and returns a second plan for the user to approve.
   */
  followUp?: Plan
  /**
   * The DNS change went through but the old project still holds the domain: the platform
   * refused, or (for a move) the new site wasn't live yet. DNS is never rolled back for this.
   */
  detachError?: { code: string; message: string; fix: string }
}

export type VerifyStep = 'dns' | 'certificate' | 'https'

export interface VerifyOptions {
  /** Called as each step starts and passes, so surfaces can show Checking → Securing → Live. */
  onStep?: (step: VerifyStep, state: 'waiting' | 'done') => void
  timeoutMs?: number
}

export interface VerifyResult {
  live: boolean
  dns: boolean
  https: boolean
  target?: TargetStatus
}

export interface DomainStatus {
  domain: string
  zone: string
  provider: string
  target?: { id: string; project: string }
  /** Managed records that are missing or were edited by hand since namewire wrote them. */
  drift: { expected: LiveRecord; found?: LiveRecord }[]
  dns?: boolean
  https?: boolean
  targetStatus?: TargetStatus
  expiresAt?: string
}

export interface DoctorResult {
  provider: string
  ok: boolean
  domains?: number
  error?: { code: string; message: string; fix: string }
}

export type Kit = ReturnType<typeof createKit>

/**
 * The engine's whole interface. Every surface (CLI, MCP, web) goes through these
 * methods, so new and already-connected domains share one code path:
 * detect → discover → plan → (user says yes) → apply → verify.
 */
export function createKit(deps: KitDeps) {
  const { store } = deps
  const fetchFn = deps.fetch ?? globalThis.fetch
  const now = deps.now ?? (() => new Date())
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))

  const providerById = (id: string) => {
    const p = deps.providers.find((x) => x.id === id)
    if (!p) throw new NamewireError('NOT_CONFIGURED', `No ${id} account is connected.`)
    return p
  }
  const targetById = (id: string) => {
    const t = deps.targets?.[id]
    if (!t) throw new NamewireError('NOT_CONFIGURED', `No ${id} account is connected.`)
    return t
  }

  /** Which connected provider manages this domain, and which of its zones holds it. */
  async function locate(domain: string, providerId?: string): Promise<{ provider: Provider; zone: string }> {
    const lock = await store.getLock(domain)
    if (lock && (!providerId || providerId === lock.provider))
      return { provider: providerById(lock.provider), zone: lock.zone }
    const candidates = providerId ? [providerById(providerId)] : deps.providers
    const errors: { provider: string; error: NamewireError }[] = []
    for (const provider of candidates) {
      try {
        const zone = zoneFor(
          domain,
          (await provider.listDomains()).map((d) => d.name),
        )
        if (zone) return { provider, zone }
      } catch (e) {
        errors.push({ provider: provider.id, error: toNamewireError(e) })
      }
    }
    if (errors.length === candidates.length && errors[0]) throw errors[0].error
    if (errors.length > 0) {
      const unchecked = errors.map(({ provider, error }) => `${provider}: ${error.message}`).join('; ')
      const fixes = errors.map(({ provider, error }) => `${provider}: ${error.fix}`).join(' ')
      throw new NamewireError(
        'ZONE_NOT_FOUND',
        `None of the accounts we could check manage ${domain}. Could not check: ${unchecked}`,
        { fix: `Resolve the account errors and try again. ${fixes}` },
      )
    }
    throw new NamewireError('ZONE_NOT_FOUND', `None of your connected accounts manage ${domain}.`)
  }

  async function readLive(provider: Provider, zone: string) {
    return (await provider.listRecords(zone)).map((r) => normalizeRecord(r, zone))
  }

  async function savePlan(input: {
    kind: PlanKind
    domain: string
    zone: string
    provider: Provider
    live: LiveRecord[]
    changes: Change[]
    adopted?: LiveRecord[]
    target?: PlanTarget
    detach?: PlanDetach
    forward?: PlanForward
    warnings?: string[]
    scopeExtra?: DnsRecord[]
  }): Promise<Plan> {
    const scope = planScope(input.changes, [...(input.adopted ?? []), ...(input.scopeExtra ?? [])])
    if (input.changes.length > 0 && input.provider.validateChanges) {
      await input.provider.validateChanges(input.zone, input.changes)
    }
    const plan: Plan = {
      version: 1,
      id: `plan_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
      kind: input.kind,
      createdAt: now().toISOString(),
      domain: input.domain,
      zone: input.zone,
      provider: input.provider.id,
      target: input.target,
      ...(input.detach && { detach: input.detach }),
      ...(input.forward && { forward: input.forward }),
      changes: input.changes,
      adopted: input.adopted ?? [],
      scope,
      liveHash: await hashRecords(input.live, scope),
      warnings: input.warnings ?? [],
    }
    await store.savePlan(plan)
    return plan
  }

  /**
   * The project a domain is leaving, when its target can let go of it. A target namewire
   * has no key for can't be asked, so the plan says to remove it by hand instead.
   */
  function leaving(domain: string, old: LockEntry['target'], warnings: string[]): PlanDetach | undefined {
    if (!old) return undefined
    const t = deps.targets?.[old.id]
    if (!t) {
      warnings.push(
        `${domain} stays attached to ${old.project} on ${old.id}: namewire has no ${old.id} key. Run \`namewire login ${old.id}\` first, or remove it in that dashboard.`,
      )
      return undefined
    }
    return t.detach ? { id: t.id, name: t.name, project: old.project } : undefined
  }

  const plan = (req: PlanRequest) => buildPlan(req)

  /**
   * `carried`: a move's detach that waits for a follow-up plan, so it isn't lost. `forwardFrom`: the
   * root this www plan forwards (see below), also carried into the follow-up.
   */
  async function buildPlan(req: PlanRequest, carried?: PlanDetach, forwardFrom?: string): Promise<Plan> {
    const domain = req.domain.trim().toLowerCase().replace(/\.$/, '')
    const { provider, zone } = await locate(domain, req.provider)
    const lock = await store.getLock(domain)

    let desired: DnsRecord[] = [...(req.records ?? [])]
    let target: PlanTarget | undefined
    let issuers: readonly string[] = []
    const targetWarnings: string[] = []
    if (req.target) {
      const t = targetById(req.target.id)
      const inspection = await t.inspect(req.target.project, domain, zone)
      if (inspection.ownedBy && inspection.ownedBy !== req.target.project) {
        throw new NamewireError(
          'CONFLICT',
          `${domain} is attached to another ${t.name} project: ${inspection.ownedBy}.`,
          {
            fix: `Remove it from ${inspection.ownedBy} first, or connect that project instead. namewire never takes a domain from another project.`,
          },
        )
      }
      // A root domain needs a CNAME (or, like Railway, a per-domain one we can't see yet) at a provider that
      // can neither flatten nor ALIAS it, but can forward: connect www and forward the root to it.
      const caps = provider.capabilities
      const rootCname =
        inspection.records.some((r) => r.type === 'CNAME' && isApex(normalizeRecord(r, zone).name, zone)) ||
        (inspection.records.length === 0 && !inspection.attached)
      if (domain === zone && !caps.apexFlattening && !caps.alias && provider.setForward && rootCname)
        return buildPlan({ ...req, domain: `www.${zone}` }, carried, zone)
      desired = [...desired, ...inspection.records]
      target = { id: t.id, name: t.name, project: req.target.project, attach: !inspection.attached }
      issuers = t.certificateIssuers
      targetWarnings.push(...(inspection.warnings ?? []))
    }
    // Some platforms (Railway) only name their records once the domain is attached: attach first, and
    // the follow-up plan after apply carries the records.
    if (desired.length === 0 && !target?.attach) {
      throw new NamewireError('VALIDATION', `Nothing to point ${domain} at.`, {
        fix: 'Pass a target (`--target`) or records.',
      })
    }

    desired = desired.map((r) => normalizeRecord(r, zone))
    const live = await readLive(provider, zone)
    if (deps.dns) await checkCaa(deps.dns, domain, zone, issuers)

    const { records, warnings } = validateRecords(desired, live, {
      zone,
      apexFlattening: provider.capabilities.apexFlattening,
      alias: provider.capabilities.alias,
      minTtl: provider.capabilities.minTtl,
    })
    const { changes, adopted, takeovers } = diffRecords({
      desired: records,
      live,
      managed: lock?.records ?? [],
    })
    for (const r of takeovers) {
      warnings.push(`Replaces ${r.type} ${r.name} → ${r.content}, which was set up outside namewire.`)
    }
    warnings.push(...targetWarnings)
    let forward: PlanForward | undefined
    if (forwardFrom) {
      forward = { from: forwardFrom, to: `https://${domain}/` }
      warnings.push(
        `Your DNS host can’t point the root of ${forwardFrom} at ${target?.name ?? 'this site'}, so namewire connects ${domain} and forwards ${forwardFrom} to it. While forwarding is on, the host manages ${forwardFrom}’s own records.`,
      )
      const current = await provider.getForward?.(forwardFrom)
      if (current && current !== forward.to)
        warnings.push(`${forwardFrom} forwards to ${current} now; this replaces that.`)
    }
    const old = lock?.target
    const moved = old && (old.id !== req.target?.id || old.project !== req.target?.project)
    const detach = carried ?? (moved ? leaving(domain, old, warnings) : undefined)
    return savePlan({
      kind: 'connect',
      domain,
      zone,
      provider,
      live,
      changes,
      adopted,
      target,
      detach,
      forward,
      warnings,
      scopeExtra: records,
    })
  }

  async function planDisconnect(domain: string): Promise<Plan> {
    const lock = await store.getLock(domain)
    if (!lock)
      throw new NamewireError('ZONE_NOT_FOUND', `namewire doesn't manage ${domain}.`, {
        fix: 'Nothing to disconnect.',
      })
    const provider = providerById(lock.provider)
    const live = await readLive(provider, lock.zone)
    const changes = diffRemoval(lock.records, live)
    const warnings: string[] = []
    const detach = leaving(domain, lock.target, warnings)
    return savePlan({
      kind: 'disconnect',
      domain,
      zone: lock.zone,
      provider,
      live,
      changes,
      detach,
      ...(lock.forward && { forward: { from: lock.forward, to: null } }),
      warnings,
      scopeExtra: lock.records,
    })
  }

  async function planRestore(domain: string, snapshotId?: string): Promise<Plan> {
    const { provider, zone } = await locate(domain)
    const snapshots = await store.listSnapshots(zone)
    const snapshot = snapshotId ? snapshots.find((s) => s.id === snapshotId) : snapshots[0]
    if (!snapshot)
      throw new NamewireError('PLAN_NOT_FOUND', `No snapshot found for ${zone}.`, {
        fix: 'Snapshots are taken before every apply.',
      })
    const live = await readLive(provider, zone)
    const under = (r: DnsRecord) => r.name === domain || r.name.endsWith(`.${domain}`)
    const names = [...new Set([...snapshot.records, ...live].filter(under).map((r) => r.name))]
    const changes = diffRestore(snapshot.records, live, names)
    return savePlan({
      kind: 'restore',
      domain,
      zone,
      provider,
      live,
      changes,
      forward: snapshot.forward,
      scopeExtra: snapshot.records.filter(under),
    })
  }

  /**
   * A write that fails part-way (say a provider deleted, then refused the create) must not
   * leave the name resolving to nothing. Put the names this plan touched back to the
   * snapshot just taken; only if that fails too does the user have to run undo.
   */
  /** `forwardChanged`: apply already removed the plan's forward, so it goes back too. */
  async function rollBack(
    provider: Provider,
    plan: Plan,
    snapshot: Snapshot,
    cause: unknown,
    forwardChanged = false,
  ) {
    const err = toNamewireError(cause)
    try {
      const live = await readLive(provider, plan.zone)
      const changes = diffRestore(snapshot.records, live, plan.scope)
      if (changes.length > 0) await provider.applyChanges(plan.zone, changes)
      const f = snapshot.forward
      if (f && forwardChanged) await provider.setForward?.(plan.zone, f.from, f.to)
      return new NamewireError(
        err.code,
        `${err.message} Nothing was left half-done: ${plan.domain} is back the way it was.`,
        { fix: err.fix, cause },
      )
    } catch (again) {
      return new NamewireError(
        'ROLLBACK_FAILED',
        `Changing ${plan.domain} failed part-way (${err.message}), and putting it back failed too.`,
        {
          fix: `Run \`namewire undo ${plan.domain}\` to restore snapshot ${snapshot.id}, taken just before. (${err.fix})`,
          cause: again,
        },
      )
    }
  }

  /** Detaching never undoes DNS: a failure comes back as a fix for the user, not a throw. */
  async function detachOld(plan: Plan, old: Target, d: PlanDetach) {
    try {
      await old.detach?.(d.project, plan.domain)
      return undefined
    } catch (e) {
      const err = toNamewireError(e)
      return new NamewireError(
        'DETACH_FAILED',
        `DNS for ${plan.domain} was changed, but it is still attached to ${d.project} on ${d.name}. ${err.message}`,
        {
          fix: `Nothing to undo: DNS stays as approved. Remove ${plan.domain} from ${d.project} in your ${d.name} dashboard. (${err.fix})`,
        },
      ).toJSON()
    }
  }

  /**
   * `opts` tune the Verify a move waits for before it detaches the old project, so a
   * surface can show progress or cap the wait.
   */
  async function apply(planId: string, opts: VerifyOptions = {}): Promise<ApplyOutcome> {
    const plan = await store.getPlan(planId)
    if (!plan) throw new NamewireError('PLAN_NOT_FOUND', `Plan ${planId} not found.`)
    const provider = providerById(plan.provider)
    const old = plan.detach ? targetById(plan.detach.id) : undefined

    const live = await readLive(provider, plan.zone)
    if ((await hashRecords(live, plan.scope)) !== plan.liveHash) {
      throw new NamewireError('STALE_PLAN', `DNS for ${plan.domain} changed after plan ${plan.id} was made.`)
    }

    const snapshot: Snapshot = {
      id: now().toISOString().replace(/[:.]/g, '-'),
      zone: plan.zone,
      takenAt: now().toISOString(),
      records: live,
    }
    const fwd = plan.forward
    if (fwd) {
      if (!provider.setForward)
        throw new NamewireError('NOT_CONFIGURED', `${plan.provider} can't forward ${fwd.from}.`)
      snapshot.forward = { from: fwd.from, to: (await provider.getForward?.(fwd.from)) ?? null }
    }
    await store.saveSnapshot(snapshot)

    const target = plan.target ? targetById(plan.target.id) : undefined
    if (target && plan.target?.attach) await target.attach(plan.target.project, plan.domain)
    // Removing a forward unlocks the name's own records, so it goes before the DNS changes.
    if (fwd && !fwd.to) await provider.setForward?.(plan.zone, fwd.from, null)
    if (plan.changes.length > 0) {
      try {
        await provider.applyChanges(plan.zone, plan.changes)
      } catch (e) {
        throw await rollBack(provider, plan, snapshot, e, Boolean(fwd && !fwd.to))
      }
    }

    // Records the platform only names after attach (Railway) mean a follow-up plan, and a forward waits for it.
    const pending =
      target && plan.target && plan.kind === 'connect'
        ? await target.inspect(plan.target.project, plan.domain, plan.zone)
        : undefined
    let after = await readLive(provider, plan.zone)
    const missing = (pending?.records ?? []).some(
      (r) => !after.some((a) => recordKey(a) === recordKey(normalizeRecord(r, plan.zone))),
    )
    const forwarded = Boolean(fwd?.to && !missing)
    if (fwd?.to && forwarded) {
      try {
        await provider.setForward?.(plan.zone, fwd.from, fwd.to)
      } catch (e) {
        throw await rollBack(provider, plan, snapshot, e)
      }
      after = await readLive(provider, plan.zone)
    }

    if (plan.kind === 'disconnect') {
      await store.deleteLock(plan.domain)
      const detachError = old && plan.detach ? await detachOld(plan, old, plan.detach) : undefined
      return { plan, snapshotId: snapshot.id, ...(detachError && { detachError }) }
    }

    const wanted = new Set([
      ...plan.adopted.map(recordKey),
      ...plan.changes.flatMap((c) =>
        c.action === 'create' ? [recordKey(c.record)] : c.action === 'update' ? [recordKey(c.to)] : [],
      ),
    ])
    const previous = await store.getLock(plan.domain)
    const lockForward = plan.kind === 'connect' ? (forwarded ? fwd?.from : previous?.forward) : undefined
    const keepFromLock =
      plan.kind === 'restore' ? [] : (previous?.records ?? []).filter((r) => !plan.scope.includes(r.name))
    await store.putLock({
      domain: plan.domain,
      zone: plan.zone,
      provider: plan.provider,
      target: plan.target
        ? { id: plan.target.id, project: plan.target.project }
        : plan.detach
          ? undefined
          : previous?.target,
      records: [...keepFromLock, ...after.filter((r) => wanted.has(recordKey(r)))],
      ...(lockForward && { forward: lockForward }),
      updatedAt: now().toISOString(),
    })

    let followUp: Plan | undefined
    if (target && plan.target && missing) {
      followUp = await buildPlan(
        { domain: plan.domain, target: { id: plan.target.id, project: plan.target.project } },
        plan.detach,
        fwd?.to ? fwd.from : undefined,
      )
    }
    if (followUp || !old || !plan.detach) return { plan, snapshotId: snapshot.id, followUp }

    // A move: the old project stays as a fallback (and `undo` keeps working) until the new site is live.
    const d = plan.detach
    const detachError = (await verify(plan.domain, opts)).live
      ? await detachOld(plan, old, d)
      : new NamewireError(
          'DETACH_FAILED',
          `${plan.domain} isn't live on the new site yet, so it is still attached to ${d.project} on ${d.name}.`,
          {
            fix: `Run \`namewire status\` until it is live, then remove ${plan.domain} from ${d.project} in your ${d.name} dashboard.`,
          },
        ).toJSON()
    return { plan, snapshotId: snapshot.id, ...(detachError && { detachError }) }
  }

  async function verify(domain: string, opts: VerifyOptions = {}): Promise<VerifyResult> {
    const lock = await store.getLock(domain)
    if (!lock)
      throw new NamewireError('ZONE_NOT_FOUND', `namewire doesn't manage ${domain} yet.`, {
        fix: 'Run `namewire connect` first.',
      })
    const deadline = now().getTime() + (opts.timeoutMs ?? 5 * 60_000)
    const target = lock.target ? deps.targets?.[lock.target.id] : undefined
    const result: VerifyResult = { live: false, dns: false, https: false }

    const poll = async (step: VerifyStep, check: () => Promise<boolean>) => {
      opts.onStep?.(step, 'waiting')
      for (let delay = 2000; ; delay = Math.min(delay * 1.5, 15_000)) {
        if (await check().catch(() => false)) {
          opts.onStep?.(step, 'done')
          return true
        }
        if (now().getTime() + delay > deadline) return false
        await sleep(delay)
      }
    }

    result.dns = deps.dns
      ? await poll('dns', () => recordsAnswer(deps.dns as DnsLookup, lock.zone, lock.records))
      : true
    if (!result.dns) return result
    if (target && lock.target) {
      const project = lock.target.project
      await poll('certificate', async () => {
        result.target = await target.verify(project, domain)
        return result.target.state === 'live'
      })
    }
    result.https = await poll('https', () => httpsAnswers(fetchFn, domain))
    result.live = result.https
    return result
  }

  async function status(domain?: string): Promise<DomainStatus[]> {
    const locks = domain
      ? [await store.getLock(domain)].filter((l): l is LockEntry => !!l)
      : await store.listLocks()
    return Promise.all(
      locks.map(async (lock) => {
        const live = await readLive(providerById(lock.provider), lock.zone)
        const drift = lock.records
          .filter((r) => !live.some((l) => recordKey(l) === recordKey(r)))
          .map((expected) => ({
            expected,
            found: live.find((l) => l.name === expected.name && l.type === expected.type),
          }))
        const s: DomainStatus = {
          domain: lock.domain,
          zone: lock.zone,
          provider: lock.provider,
          target: lock.target,
          drift,
        }
        const target = lock.target ? deps.targets?.[lock.target.id] : undefined
        const [dns, https, targetStatus, rdap] = await Promise.all([
          deps.dns ? recordsAnswer(deps.dns, lock.zone, lock.records).catch(() => false) : undefined,
          httpsAnswers(fetchFn, lock.domain),
          target && lock.target
            ? target.verify(lock.target.project, lock.domain).catch(() => undefined)
            : undefined,
          rdapLookup(lock.zone, fetchFn).catch(() => null),
        ])
        return { ...s, dns, https, targetStatus, expiresAt: rdap?.expiresAt }
      }),
    )
  }

  async function doctor(): Promise<DoctorResult[]> {
    return Promise.all(
      deps.providers.map(async (p) => {
        try {
          return { provider: p.id, ok: true, domains: (await p.listDomains()).length }
        } catch (e) {
          const err = toNamewireError(e)
          return { provider: p.id, ok: false, error: { code: err.code, message: err.message, fix: err.fix } }
        }
      }),
    )
  }

  async function checkAvailability(names: readonly string[]): Promise<Quote[]> {
    const registrar = deps.providers.find((p) => p.checkAvailability)
    if (registrar?.checkAvailability) return registrar.checkAvailability(names)
    // No registrar account yet: the registry itself can say whether a name is taken.
    return Promise.all(
      names.map(async (name) => ({ name, available: (await rdapLookup(name, fetchFn)) === null })),
    )
  }

  return {
    locate,
    plan,
    planDisconnect,
    planRestore,
    apply,
    verify,
    status,
    doctor,
    checkAvailability,
    getPlan: (id: string) => store.getPlan(id),
  }
}

