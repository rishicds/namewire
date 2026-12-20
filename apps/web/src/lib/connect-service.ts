import type { ApplyOutcome, DnsRecord, Plan, VerifyResult } from '@rishicds/namewire-core'

/**
 * THE seam between the Connect UI and the server. Everything the wizard needs from a
 * server goes through this file; the routes live in app/api and run core's Kit per user.
 */

export interface PluginInfo {
  id: string
  name: string
  kind: 'provider' | 'target'
  tokenUrl?: string
  scopes?: string[]
  setupHint?: string
  fields: { key: string; label: string; secret?: boolean; optional?: boolean }[]
}

export interface ConnectedAccount {
  pluginId: string
  /** What to call it in the UI, e.g. "Cloudflare". */
  name: string
}

/** Server errors carry a plain-English message and fix; show both. */
async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { 'content-type': 'application/json' } : undefined,
  })
  if (res.status === 401) {
    window.location.href = `/auth/sign-in?next=${encodeURIComponent(window.location.pathname)}`
    throw new Error('Sign in to continue.')
  }
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const e = (body as { error?: { message?: string; fix?: string } | string }).error
    const msg = typeof e === 'string' ? e : [e?.message, e?.fix].filter(Boolean).join(' ')
    throw new Error(msg || 'That didn’t work. Try again.')
  }
  return body as T
}

export const getPlugin = (id: string) => call<PluginInfo>(`/api/plugins/${encodeURIComponent(id)}`)

/** Link an account: the server tests the key with one read call and stores it encrypted. */
export const connectAccount = (pluginId: string, credentials: Record<string, string>) =>
  call<ConnectedAccount>('/api/connections', {
    method: 'POST',
    body: JSON.stringify({ pluginId, credentials }),
  })

export const listConnections = () =>
  call<{ connections: (ConnectedAccount & { createdAt: string })[] }>('/api/connections')

export const removeConnection = (pluginId: string) =>
  call<void>(`/api/connections?plugin=${encodeURIComponent(pluginId)}`, { method: 'DELETE' })

export interface PlanInput {
  domain: string
  provider: string
  target?: { id: string; project: string }
  records?: DnsRecord[]
}

/** A real plan from live records. Read-only on the server. */
export const planConnect = (input: PlanInput) =>
  call<{ plan: Plan }>('/api/plans', { method: 'POST', body: JSON.stringify(input) }).then((r) => r.plan)

export type Phase = 'checking' | 'securing' | 'live'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Apply an approved plan by ID, then poll Verify until the site is live (or the user leaves).
 * Returns a follow-up plan when the platform asks for one more ownership record: that one
 * needs its own yes.
 */
export async function applyPlan(
  plan: Plan,
  onPhase: (phase: Phase) => void,
  signal?: AbortSignal,
): Promise<{ followUp?: Plan }> {
  onPhase('checking')
  const { outcome } = await call<{ outcome: ApplyOutcome }>(`/api/plans/${plan.id}/apply`, {
    method: 'POST',
    signal,
  })
  if (outcome.followUp) return { followUp: outcome.followUp }
  await waitUntilLive(plan, onPhase, signal)
  return {}
}

/**
 * Checking → Securing → Live, from the zone's own nameservers, the certificate and HTTPS.
 * `manual`: the user added the records by hand, so check the plan's records directly.
 */
export async function waitUntilLive(
  plan: Plan,
  onPhase: (phase: Phase) => void,
  signal?: AbortSignal,
  manual = false,
) {
  const records = plan.changes.flatMap((c) =>
    c.action === 'create' ? [c.record] : c.action === 'update' ? [c.to] : [],
  )
  const check = () =>
    manual
      ? call<VerifyResult>('/api/verify', {
          method: 'POST',
          body: JSON.stringify({ domain: plan.domain, zone: plan.zone, records }),
          signal,
        })
      : call<VerifyResult>(`/api/verify?domain=${encodeURIComponent(plan.domain)}`, { signal })
  onPhase('checking')
  // ponytail: polls every 5s for up to 15 min; the PRD's "it's live" email covers the tab being closed.
  for (let i = 0; i < 180 && !signal?.aborted; i++) {
    const v = await check().catch(() => undefined)
    if (v?.live) return onPhase('live')
    if (v?.dns) onPhase('securing')
    await wait(5000)
  }
}
