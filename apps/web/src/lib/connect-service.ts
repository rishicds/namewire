import type { Plan } from '@rishicds/namewire-core'

/**
 * THE seam between the Connect UI and the real backend.
 *
 * Everything the wizard needs from a server goes through this file. Today it is a
 * preview: nothing leaves the browser, success is simulated. v0.2 (PRD Step 5b) adds
 * sign-in, an encrypted per-user token store and these endpoints; swap the bodies
 * below and the UI does not change.
 */

export type ConnectRequest =
  | { method: 'oauth'; companyId: string }
  | { method: 'token'; companyId: string; token: string }
  | { method: 'manual'; companyId: string }

export interface ConnectedAccount {
  companyId: string
  /** What to call it in the UI, e.g. "Cloudflare". */
  label: string
}

/** True until the v0.2 backend is live. The UI shows an honest "Preview" note while it is. */
export const IS_PREVIEW = true

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Link the account that holds the domain's settings.
 * TODO(v0.2): oauth → redirect to `/api/oauth/<company>/start` and resume on callback;
 * token → POST `/api/connections` (server tests it with one read call, encrypts it at
 * rest with the per-user key, never returns it); manual → nothing to store.
 */
export async function connectAccount(req: ConnectRequest, label: string): Promise<ConnectedAccount> {
  if (req.method === 'token' && req.token.trim().length < 8) {
    throw new Error('That key looks too short. Copy it again, all of it.')
  }
  await wait(req.method === 'manual' ? 200 : 1100)
  return { companyId: req.companyId, label }
}

export type Phase = 'checking' | 'securing' | 'live'

/**
 * Apply an approved plan and report progress until the site is live.
 * TODO(v0.2): POST `/api/plans/<id>/apply` (server re-reads live records, refuses a stale
 * plan, snapshots, applies via core's kit.apply()), then stream phases from core's verify
 * (authoritative answer → certificate → HTTPS 200) and send the "it's live" email.
 */
export async function applyPlan(
  _plan: Plan,
  onPhase: (phase: Phase) => void,
  signal?: AbortSignal,
): Promise<void> {
  const steps: [Phase, number][] = [
    ['checking', 0],
    ['securing', 2200],
    ['live', 2400],
  ]
  for (const [phase, delay] of steps) {
    await wait(delay)
    if (signal?.aborted) return
    onPhase(phase)
  }
}
