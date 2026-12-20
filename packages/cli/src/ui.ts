import * as p from '@clack/prompts'
import {
  describePlan,
  formatChange,
  formatForward,
  type Plan,
  REPO_URL,
  TELEMETRY_NOTICE,
  telemetryEnabled,
  toNamewireError,
} from '@rishicds/namewire-core'
import pc from 'picocolors'

/** How this run talks to the user: interactive prompts, or `--yes` / `--json` script mode. */
export interface Io {
  json: boolean
  yes: boolean
  /** A human is at a terminal and can answer prompts. */
  interactive: boolean
}

export function createIo(args: { json?: boolean; yes?: boolean }): Io {
  const json = !!args.json
  return {
    json,
    yes: !!args.yes,
    interactive: !json && !!process.stdout.isTTY && !!process.stdin.isTTY && !p.isCI(),
  }
}

export class Cancelled extends Error {}

/** Unwrap a clack answer; Ctrl-C anywhere ends the command cleanly. */
export function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) throw new Cancelled()
  return value as Exclude<T, symbol>
}

const glyph = { create: pc.green('+'), update: pc.yellow('~'), delete: pc.red('-') } as const

export function renderPlan(plan: Plan, providerName: string) {
  const summary = describePlan(plan)
  const lines = plan.changes.map((c) => `${glyph[c.action]} ${formatChange(c).slice(2)}`)
  if (plan.target?.attach)
    lines.unshift(`${pc.cyan('↗')} attach ${plan.domain} to ${plan.target.project} on ${plan.target.name}`)
  if (plan.forward) lines.push(pc.cyan(formatForward(plan.forward)))
  if (plan.detach)
    lines.push(`${pc.cyan('↘')} detach ${plan.domain} from ${plan.detach.project} on ${plan.detach.name}`)
  const body = [
    pc.bold(summary.headline),
    ...summary.notes.map((n) => pc.dim(n)),
    ...(lines.length ? ['', ...lines] : []),
    ...(plan.warnings.length ? ['', ...plan.warnings.map((w) => `${pc.yellow('!')} ${w}`)] : []),
    '',
    pc.dim(`${summary.counts} · at ${providerName} · ${plan.id}`),
  ]
  p.note(body.join('\n'), 'Plan')
}

/** Print the result of a command: JSON for scripts, nothing extra for humans (they saw the prompts). */
export function emit(io: Io, result: unknown) {
  if (io.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
}

export function reportError(io: Io, e: unknown): never {
  if (e instanceof Cancelled) {
    if (!io.json) p.cancel('Cancelled. Nothing was changed.')
    process.exit(130)
  }
  const err = toNamewireError(e)
  if (io.json) {
    process.stdout.write(`${JSON.stringify({ error: err.toJSON() }, null, 2)}\n`)
  } else {
    p.log.error(`${pc.bold(err.message)}\n${pc.dim(err.code)}`)
    p.log.info(`${pc.cyan('Fix:')} ${err.fix}`)
    if (process.env.DEBUG && err.cause) console.error(err.cause)
  }
  process.exit(1)
}

/** Spinner that stays silent in JSON mode. */
export function task(io: Io, message: string) {
  if (io.json) return { stop: (_?: string) => {}, message: (_?: string) => {}, error: (_?: string) => {} }
  const s = p.spinner()
  s.start(message)
  return s
}

export { p, pc }

const ART = [
  '███╗   ██╗ █████╗ ███╗   ███╗███████╗██╗    ██╗██╗██████╗ ███████╗',
  '████╗  ██║██╔══██╗████╗ ████║██╔════╝██║    ██║██║██╔══██╗██╔════╝',
  '██╔██╗ ██║███████║██╔████╔██║█████╗  ██║ █╗ ██║██║██████╔╝█████╗',
  '██║╚██╗██║██╔══██║██║╚██╔╝██║██╔══╝  ██║███╗██║██║██╔══██╗██╔══╝',
  '██║ ╚████║██║  ██║██║ ╚═╝ ██║███████╗╚███╔███╔╝██║██║  ██║███████╗',
  '╚═╝  ╚═══╝╚═╝  ╚═╝╚═╝     ╚═╝╚══════╝ ╚══╝╚══╝ ╚═╝╚═╝  ╚═╝╚══════╝',
]
// One 256-colour shade per row: cyan at the top fading to violet.
const SHADES = [51, 45, 39, 33, 63, 99]

/** A clickable terminal hyperlink (OSC 8). Terminals without support print just the text. */
export function link(url: string, text = url, on = !!process.stderr.isTTY): string {
  return on ? `\x1b]8;;${url}\x07${text}\x1b]8;;\x07` : text
}

/** The startup banner: block letters, tagline, star link, and the telemetry notice. */
export function banner(
  version: string,
  color = pc.isColorSupported,
  telemetry = telemetryEnabled(process.env),
): string {
  const paint = (s: string, i: number) => (color ? `\x1b[38;5;${SHADES[i]}m${s}\x1b[39m` : s)
  return [
    '',
    ...ART.map((row, i) => `  ${paint(row, i)}`),
    '',
    `  ${pc.bold('Point any domain at any site.')} ${pc.dim(`v${version} · every change shown first`)}`,
    `  ${pc.yellow('★')} ${link(REPO_URL, 'Star namewire on GitHub', color)} ${pc.dim(`(${REPO_URL.replace('https://', '')})`)}`,
    ...(telemetry ? [`  ${pc.dim(TELEMETRY_NOTICE)}`] : []),
    '',
  ].join('\n')
}
