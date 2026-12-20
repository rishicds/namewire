import {
  type DnsRecord,
  diffRecords,
  type Plan,
  POINTING_TYPES,
  parsePastedRecords,
  planScope,
  validateRecords,
} from '@rishicds/namewire-core'
import { companyById, platformById, previewRecords } from './catalog'

/**
 * The Connect wizard as a pure state machine: no React, no fetch, no timers.
 * Components dispatch actions; I/O lives in lib/ and reports back through actions.
 */

export const STEPS = [
  { id: 'site', label: 'Your site' },
  { id: 'domain', label: 'Your domain' },
  { id: 'account', label: 'Connect' },
  { id: 'plan', label: 'Review' },
  { id: 'live', label: 'Go live' },
] as const

export type StepId = (typeof STEPS)[number]['id']
export type Phase = 'idle' | 'checking' | 'securing' | 'live'

/** Used to show pasted settings in plain words before the real domain is known. */
export const PLACEHOLDER_ZONE = 'yourdomain.com'

export interface WizardState {
  step: number
  platformId?: string
  pasted: string
  serverIp: string
  hasDomain?: boolean
  /** The chosen domain, lower-case. */
  domain: string
  /** Company whose account holds the domain's settings. */
  companyId?: string
  /** Set once the account connection succeeded. */
  accountLabel?: string
  /** One-click platforms: the user's platform account is linked… */
  targetLinked?: boolean
  /** …and this is the project on it (a Vercel project, a Netlify site, a Fly app). */
  project: string
  /** The platform asked for one more ownership record after the first apply: needs its own yes. */
  followUp?: Plan
  /** Why the last apply failed, in plain words. */
  error?: string
  phase: Phase
}

export type Action =
  | { type: 'pickPlatform'; id: string }
  | { type: 'paste'; text: string }
  | { type: 'serverIp'; ip: string }
  | { type: 'hasDomain'; value: boolean }
  | { type: 'chooseDomain'; domain: string; companyId: string }
  | { type: 'accountConnected'; label: string }
  | { type: 'targetLinked' }
  | { type: 'project'; name: string }
  | { type: 'followUp'; plan: Plan }
  | { type: 'failed'; message: string }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'goto'; step: number }
  | { type: 'phase'; phase: Phase }

export const initialState: WizardState = {
  step: 0,
  pasted: '',
  serverIp: '',
  domain: '',
  project: '',
  phase: 'idle',
}

const PLAN_STEP = STEPS.findIndex((s) => s.id === 'plan')

export function reducer(state: WizardState, action: Action): WizardState {
  // Once the change is running, the earlier answers are locked in.
  if (state.phase !== 'idle' && !['phase', 'followUp', 'failed'].includes(action.type)) return state
  switch (action.type) {
    case 'pickPlatform':
      return action.id === state.platformId
        ? state
        : { ...state, platformId: action.id, targetLinked: false, project: '' }
    case 'targetLinked':
      return { ...state, targetLinked: true }
    case 'project':
      return { ...state, project: action.name.trim() }
    case 'followUp':
      return { ...state, phase: 'idle', step: PLAN_STEP, followUp: action.plan, error: undefined }
    case 'failed':
      return { ...state, phase: 'idle', step: PLAN_STEP, error: action.message }
    case 'paste':
      return { ...state, pasted: action.text }
    case 'serverIp':
      return { ...state, serverIp: action.ip.trim() }
    case 'hasDomain':
      return { ...state, hasDomain: action.value, domain: '', companyId: undefined, accountLabel: undefined }
    case 'chooseDomain': {
      const domain = action.domain.trim().toLowerCase()
      const same = domain === state.domain && action.companyId === state.companyId
      return {
        ...state,
        domain,
        companyId: action.companyId,
        accountLabel: same ? state.accountLabel : undefined,
      }
    }
    case 'accountConnected':
      return { ...state, accountLabel: action.label }
    case 'next':
      return canContinue(state) ? { ...state, step: Math.min(state.step + 1, STEPS.length - 1) } : state
    case 'back':
      return { ...state, step: Math.max(state.step - 1, 0) }
    case 'goto':
      return action.step >= 0 && action.step < state.step ? { ...state, step: action.step } : state
    case 'phase':
      return { ...state, phase: action.phase, step: action.phase === 'idle' ? state.step : STEPS.length - 1 }
  }
}

// ── Selectors ───────────────────────────────────────────────────────────────

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
const IPV6 = /^[0-9a-f:]+$/i
export const isIp = (s: string) => IPV4.test(s) || (s.includes(':') && IPV6.test(s) && s.length <= 39)

/** The records the site needs, resolved against the chosen domain (or a placeholder). */
export function desiredRecords(state: WizardState): DnsRecord[] {
  const zone = state.domain || PLACEHOLDER_ZONE
  const platform = platformById(state.platformId)
  if (!platform) return []
  if (platform.kind === 'builder') return parsePastedRecords(state.pasted, zone)
  if (platform.kind === 'server') {
    return isIp(state.serverIp)
      ? [
          {
            name: zone,
            type: state.serverIp.includes(':') ? 'AAAA' : 'A',
            content: state.serverIp.toLowerCase(),
          },
        ]
      : []
  }
  return state.domain ? previewRecords(platform.id, state.domain) : []
}

/** What this step still needs before Continue works, in plain words; undefined when it's ready. */
export function nextNeed(state: WizardState): string | undefined {
  switch (STEPS[state.step]?.id) {
    case 'site': {
      const platform = platformById(state.platformId)
      if (!platform) return 'Pick where your site is.'
      if (platform.kind === 'api') {
        if (!state.targetLinked) return `Link ${platform.name} to continue.`
        return state.project ? undefined : `Add your project’s name on ${platform.name}.`
      }
      if (platform.kind === 'server' && !isIp(state.serverIp)) return 'Add your server’s address.'
      if (!state.pasted.trim() && platform.kind !== 'server') return `Paste what ${platform.name} shows you.`
      // Pasted settings must include at least one that says where the site lives.
      return desiredRecords(state).some((r) => POINTING_TYPES.has(r.type))
        ? undefined
        : 'We need the setting that says where your site lives.'
    }
    case 'domain':
      if (state.domain && state.companyId) return undefined
      if (state.hasDomain === true) return 'Type your domain so we can find where it lives.'
      if (state.hasDomain === false) return 'Pick a name, then tell us where you bought it.'
      return 'Tell us whether you have a domain.'
    case 'account':
      return state.accountLabel ? undefined : 'Connect where your domain lives.'
    default:
      return 'Nothing to continue to.'
  }
}

export const canContinue = (state: WizardState) => nextNeed(state) === undefined

/** What the server needs to build the real plan: the platform's project, or the records to point with. */
export function planInput(state: WizardState): {
  domain: string
  provider: string
  target?: { id: string; project: string }
  records?: DnsRecord[]
} {
  const platform = platformById(state.platformId)
  const base = { domain: state.domain, provider: state.companyId ?? '' }
  if (platform?.kind === 'api') return { ...base, target: { id: platform.id, project: state.project } }
  if (platform?.kind === 'server') return { ...base, target: { id: 'server', project: state.serverIp } }
  return { ...base, records: desiredRecords(state) }
}

export interface PlanResult {
  plan?: Plan
  /** A rule the records break, in plain words, plus the technical reason for "Show details". */
  problem?: { message: string; details: string }
}

/**
 * Build the plan the user approves. In the browser we can't read the live records yet
 * (that needs the connected account, server side), so everything is a create.
 * TODO(v0.2): build this on the server with kit.planConnect() so live records, adoption
 * and the stale-plan hash are real.
 */
export function buildPlan(state: WizardState, id: string, now: Date): PlanResult {
  const platform = platformById(state.platformId)
  const company = companyById(state.companyId)
  if (!platform || !state.domain) return {}
  let records: DnsRecord[]
  let warnings: string[]
  try {
    ;({ records, warnings } = validateRecords(desiredRecords(state), [], {
      zone: state.domain,
      apexFlattening: state.companyId === 'cloudflare',
      minTtl: 60,
    }))
  } catch (e) {
    return {
      problem: {
        message: `${company?.name ?? 'Your domain company'} can't point the main address ${state.domain} this way. Try www.${state.domain} instead, or move the domain to Cloudflare.`,
        details: e instanceof Error ? e.message : String(e),
      },
    }
  }
  // The CLI and MCP get this from the server target's plan; same caveat, in plain words.
  if (platform.kind === 'server')
    warnings.push(
      'Use a server address that never changes (a reserved or static IP). If it changes, for example after a restart, the site stops loading.',
    )
  // Step by step there is no server-side attach, so the platform side is the user's to do too.
  const manual = !company || company.method === 'manual'
  if (platform.kind === 'api' && manual)
    warnings.push(`Also add ${state.domain} to your project in ${platform.name}’s domain settings.`)
  const { changes, adopted } = diffRecords({ desired: records, live: [], managed: [] })
  return {
    plan: {
      version: 1,
      id,
      kind: 'connect',
      createdAt: now.toISOString(),
      domain: state.domain,
      zone: state.domain,
      provider: state.companyId ?? 'manual',
      // describePlan says "your <name> site"; "Somewhere else" has no name worth saying.
      target:
        platform.id === 'other'
          ? undefined
          : {
              id: platform.id,
              name: platform.kind === 'server' ? 'server' : platform.name,
              project: 'your project',
              attach: platform.kind === 'api' && !manual,
            },
      changes,
      adopted,
      scope: planScope(changes, records),
      liveHash: '',
      warnings,
    },
  }
}
