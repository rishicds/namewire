import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import {
  CONFIDENT,
  type DnsRecord,
  detectTargets,
  NamewireError,
  type PlanRequest,
  parsePastedRecords,
} from '@rishicds/namewire-core'
import { httpsSnippet } from '@rishicds/namewire-target-server'
import { defineCommand } from 'citty'
import { confirmAndApply } from '../flow.ts'
import { createRuntime, isProvider, isTarget, type Runtime } from '../runtime.ts'
import { readCredentials, readGlobalConfig, readProjectConfig, writeProjectConfig } from '../settings.ts'
import { answer, createIo, emit, type Io, p, pc, reportError } from '../ui.ts'
import { findPlugin, loginTo } from './login.ts'

export const planArgs = {
  domain: { type: 'string', description: 'Domain to connect, e.g. app.example.com' },
  target: { type: 'string', description: 'Where the site runs: vercel, netlify, fly, server' },
  project: { type: 'string', description: 'Project, app or site on the target (detected from the repo)' },
  ip: { type: 'string', description: 'Server IP, for --target server' },
  records: {
    type: 'string',
    description: 'File with records a site builder showed you (paste-records mode)',
  },
  provider: {
    type: 'string',
    description: 'Use this DNS provider instead of searching every connected account',
  },
  yes: { type: 'boolean', alias: 'y', description: 'Apply without asking (the plan is still printed)' },
  'dry-run': { type: 'boolean', description: 'Only show the plan. Exit code 2 if it has changes' },
  json: { type: 'boolean', description: 'Machine-readable output' },
} as const

export default defineCommand({
  meta: {
    name: 'connect',
    description: 'Detect your deployment, pick a domain, show the plan, apply it and wait until it is live',
  },
  args: planArgs,
  async run({ args }) {
    const io = createIo(args)
    try {
      if (!io.json) p.intro(pc.bgCyan(pc.black(' namewire connect ')))
      let rt = await createRuntime()
      // `namewire connect shop.com` reads like the other commands; --domain still works.
      const request = await buildRequest(rt, io, { ...args, domain: args.domain ?? args._[0] })
      rt = await ensureProvider(await createRuntime(), io)

      const plan = await rt.kit.plan(request)
      const result = await confirmAndApply(rt, io, plan, { dryRun: args['dry-run'] })
      if (result.applied) {
        const config = await readProjectConfig(rt.cwd)
        await writeProjectConfig(rt.cwd, {
          ...config,
          domain: plan.domain,
          provider: plan.provider,
          target: request.target,
        })
        if (request.target?.id === 'server' && !io.json) {
          const snippet = httpsSnippet(plan.domain)
          p.note(
            `${pc.dim('# Caddyfile')}\n${snippet.caddy}\n\n${pc.dim('# or certbot')}\n${snippet.certbot}`,
            'HTTPS lives on your server: add one of these',
          )
        }
        if (!io.json)
          p.outro(result.verify?.live ? `Done. ${pc.dim('Choices saved to domains.config.ts')}` : 'Applied.')
      }
      emit(io, result)
    } catch (e) {
      reportError(io, e)
    }
  },
})

type PlanArgs = { [K in keyof typeof planArgs]?: K extends 'yes' | 'dry-run' | 'json' ? boolean : string }

/** Detect step + domain choice → a PlanRequest. Shared with `move`. */
export async function buildRequest(rt: Runtime, io: Io, args: PlanArgs): Promise<PlanRequest> {
  const config = await readProjectConfig(rt.cwd)
  let records: DnsRecord[] | undefined
  let target = !args.target && !args.records ? config.target : undefined

  if (args.records) {
    // Paste-records mode: domain must be known before names can be resolved.
    const domain = await chooseDomain(io, args.domain ?? config.domain, basename(rt.cwd))
    const text = args.records === '-' ? await readStdin() : await readFile(args.records, 'utf8')
    records = parsePastedRecords(text, domain)
    if (records.length === 0)
      throw new NamewireError('VALIDATION', 'No records found in that file.', {
        fix: 'Paste the records exactly as the builder shows them.',
      })
    return { domain, records, provider: args.provider ?? config.provider }
  }

  if (!target) target = await detectTarget(rt, io, args)
  const plugin = findPlugin(rt, target.id)
  if (!readCredentials(plugin)) await loginTo(rt, io, plugin)

  const domain = await chooseDomain(
    io,
    args.domain ?? config.domain,
    target.id === 'server' ? basename(rt.cwd) : target.project,
  )
  return { domain, target, provider: args.provider ?? config.provider }
}

async function detectTarget(rt: Runtime, io: Io, args: PlanArgs) {
  const targets = rt.plugins.filter(isTarget)
  if (args.target) {
    const id = findPlugin(rt, args.target).id
    const detected = (await detectTargets(rt.cwd, targets)).find((d) => d.target === id)
    const project =
      id === 'server'
        ? (args.ip ?? (await ask(io, 'Server IP address', '')))
        : (args.project ??
          detected?.project ??
          (await ask(io, 'Project name on the platform', basename(rt.cwd))))
    return { id, project }
  }

  const found = await detectTargets(rt.cwd, targets)
  const best = found[0]
  if (best && (best.confidence >= CONFIDENT || !io.interactive) && best.project) {
    if (!io.json)
      p.log.step(
        `Found a ${findPlugin(rt, best.target).name} project ${pc.bold(best.project)} ${pc.dim(`(${best.reason})`)}`,
      )
    return { id: best.target, project: args.project ?? best.project }
  }
  if (!io.interactive) throw new NamewireError('NOT_DETECTED', `Could not tell where ${rt.cwd} is deployed.`)

  const id = answer(
    await p.select({
      message: best
        ? `Looks like ${findPlugin(rt, best.target).name}. Where does this site run?`
        : 'Where does this site run?',
      initialValue: best?.target,
      options: targets.map((t) => ({ value: t.id, label: t.name })),
    }),
  )
  const guess = found.find((d) => d.target === id)?.project
  const project =
    id === 'server'
      ? (args.ip ?? (await ask(io, 'Server IP address', '')))
      : await ask(io, 'Project name on the platform', guess || basename(rt.cwd))
  return { id, project }
}

/** Suggest `<project>.<base>` from `set-base`; the user accepts or types another. */
async function chooseDomain(io: Io, given: string | undefined, project: string): Promise<string> {
  if (given) return normalizeDomain(given)
  const { base } = await readGlobalConfig()
  const suggestion = base ? `${slug(project)}.${base}` : undefined
  if (!io.interactive) {
    if (suggestion) return suggestion
    throw new NamewireError('VALIDATION', 'Which domain?', {
      fix: 'Pass --domain, or set a default with `namewire set-base example.com`.',
    })
  }
  const value = answer(
    await p.text({
      message: 'Which domain should point at it?',
      placeholder: suggestion ?? 'app.example.com',
      defaultValue: suggestion,
      validate: (v) =>
        v || suggestion
          ? /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v || suggestion || '')
            ? undefined
            : 'That does not look like a domain'
          : 'Type a domain',
    }),
  )
  return normalizeDomain(value || (suggestion as string))
}

/** No DNS account yet? Walk through connecting one right here instead of failing. */
async function ensureProvider(rt: Runtime, io: Io): Promise<Runtime> {
  if (rt.connected.some(isProvider)) return rt
  if (!io.interactive)
    throw new NamewireError('NOT_CONFIGURED', 'No DNS provider connected.', {
      fix: 'Run `namewire login cloudflare` (or porkbun, spaceship).',
    })
  p.log.info("Next, connect the account where your domain's DNS lives.")
  const id = answer(
    await p.select({
      message: 'Where is your domain managed?',
      options: rt.plugins.filter(isProvider).map((x) => ({
        value: x.id,
        label: x.name,
        hint: x.id === 'cloudflare' ? 'recommended' : undefined,
      })),
    }),
  )
  await loginTo(rt, io, findPlugin(rt, id))
  return createRuntime(rt.cwd)
}

async function ask(io: Io, message: string, fallback: string) {
  if (!io.interactive) {
    if (fallback) return fallback
    throw new NamewireError('VALIDATION', `${message} is required.`, {
      fix: 'Pass it as a flag (see `namewire connect --help`).',
    })
  }
  return answer(await p.text({ message, defaultValue: fallback, placeholder: fallback })) || fallback
}

const normalizeDomain = (d: string) =>
  d
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/.]+$/, '')
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63) || 'app'

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString('utf8')
}
