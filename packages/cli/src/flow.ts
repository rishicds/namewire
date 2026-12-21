import { spawn } from 'node:child_process'
import {
  type ApplyOutcome,
  countConnect,
  NamewireError,
  type Plan,
  type VerifyResult,
  type VerifyStep,
} from '@rishicds/namewire-core'
import type { Runtime } from './runtime.ts'
import { answer, type Io, p, pc, renderPlan, task } from './ui.ts'

export interface FlowResult {
  plan: Plan
  applied: boolean
  outcome?: ApplyOutcome
  verify?: VerifyResult
}

const STEP_LABEL: Record<VerifyStep, string> = {
  dns: 'Checking',
  certificate: 'Securing (HTTPS)',
  https: 'Going live',
}

/**
 * The one rule: show the plan, then wait for yes. Shared by connect, move, disconnect
 * and undo. Exit code 2 on `--dry-run` with changes, so scripts can gate on it.
 */
export async function confirmAndApply(
  rt: Runtime,
  io: Io,
  first: Plan,
  opts: { dryRun?: boolean; verify?: boolean } = {},
): Promise<FlowResult> {
  let plan = first
  let outcome: ApplyOutcome | undefined
  const providerName = rt.pluginById(plan.provider)?.name ?? plan.provider
  const noop = (pl: Plan) => pl.changes.length === 0 && !pl.target?.attach && !pl.detach && !pl.forward

  for (;;) {
    if (!io.json) renderPlan(plan, providerName)
    if (opts.dryRun) {
      if (!noop(plan)) process.exitCode = 2
      return { plan, applied: false }
    }
    // Adopting changes nothing in DNS, so it needs no yes: it only writes the lockfile.
    if (!noop(plan) && !io.yes) {
      if (!io.interactive) {
        throw new NamewireError('VALIDATION', 'This plan changes DNS and needs a yes.', {
          fix: 'Review the plan, then re-run with --yes to apply it.',
        })
      }
      if (!answer(await p.confirm({ message: 'Apply this plan?', initialValue: false }))) {
        p.outro(pc.dim('Nothing was changed.'))
        return { plan, applied: false }
      }
    }
    const s = task(io, noop(plan) ? 'Adopting…' : 'Applying…')
    // A move verifies the new site before it detaches the old project: show those steps.
    outcome = await rt.kit.apply(plan.id, {
      onStep: (step, state) => {
        if (state === 'waiting') s.message(`${STEP_LABEL[step]}…`)
      },
    })
    s.stop(
      noop(plan)
        ? `Adopted ${plan.domain}. Recorded in namewire.lock.`
        : `Applied. Snapshot ${pc.dim(outcome.snapshotId)} saved for undo.`,
    )
    if (outcome.detachError) {
      process.exitCode = 1
      if (!io.json)
        p.log.warn(`${outcome.detachError.message}\n${pc.cyan('Fix:')} ${outcome.detachError.fix}`)
    }
    if (!outcome.followUp) break
    if (!io.json)
      p.log.info(
        `${plan.target?.name ?? 'The platform'} needs one more record to confirm you own the domain.`,
      )
    plan = outcome.followUp
  }

  // The ping (≤2s) runs alongside verify, and is awaited before returning or throwing: the CLI
  // exits straight after an error (and Ctrl+C during verify), which would drop it mid-flight.
  const counted = plan.kind === 'connect' ? countConnect('cli', process.env) : undefined
  try {
    if (opts.verify === false || plan.kind === 'disconnect') return { plan, applied: true, outcome }
    return { plan, applied: true, outcome, verify: await verifyLive(rt, io, plan.domain) }
  } finally {
    await counted
  }
}

export async function verifyLive(rt: Runtime, io: Io, domain: string): Promise<VerifyResult> {
  const s = task(io, `${STEP_LABEL.dns}…`)
  const result = await rt.kit.verify(domain, {
    onStep: (step, state) => {
      if (state === 'waiting') s.message(`${STEP_LABEL[step]}…`)
    },
  })
  if (result.live) s.stop(`${pc.green('Live')} → ${pc.bold(pc.underline(`https://${domain}`))}`)
  else
    s.error(
      result.dns
        ? `Still securing ${domain}. ${result.target?.message ?? 'Certificates can take a few minutes.'} Run \`namewire status\` to check again.`
        : `DNS for ${domain} hasn't answered yet. Run \`namewire status\` in a few minutes.`,
    )
  return result
}

/** Best-effort: open a URL in the default browser. The URL is always printed too. */
export function openUrl(url: string) {
  const [cmd, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]]
  try {
    spawn(cmd, args as string[], { stdio: 'ignore', detached: true })
      .on('error', () => {})
      .unref()
  } catch {}
}
