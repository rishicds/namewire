/**
 * namewire as MCP tools. No new logic: every tool is a thin call into the same Kit the
 * CLI uses, and returns the same error codes and fixes so the agent can explain them.
 *
 * Deliberately absent: nameserver changes, migrations, transfers and registration.
 * Those stay CLI-only. `apply_plan` is annotated destructive so clients ask the user.
 */

import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import {
  countConnect,
  describePlan,
  detectTargets,
  formatChange,
  formatForward,
  type Kit,
  type Plan,
  REPO_URL,
  type TargetPlugin,
  toNamewireError,
} from '@rishicds/namewire-core'
import { z } from 'zod'

export interface McpOptions {
  kit: Kit
  targetPlugins: readonly TargetPlugin[]
  /** Project folder `detect_project` looks in by default. */
  cwd: string
  version: string
}

type ToolResult = {
  content: { type: 'text'; text: string }[]
  structuredContent?: Record<string, unknown>
  isError?: boolean
}

/** Run a tool body; failures come back as `isError` results with code + plain-English fix, never as thrown protocol errors. */
async function runTool(
  body: () => Promise<{ text: string; data: Record<string, unknown> }>,
): Promise<ToolResult> {
  try {
    const { text, data } = await body()
    return { content: [{ type: 'text', text }], structuredContent: data }
  } catch (e) {
    const err = toNamewireError(e).toJSON()
    return {
      content: [{ type: 'text', text: `${err.code}: ${err.message}\nFix: ${err.fix}` }],
      structuredContent: { error: err },
      isError: true,
    }
  }
}

/** What the user must see before approving: plain words first, then the exact record changes. */
export function renderPlanText(plan: Plan): string {
  const s = describePlan(plan)
  return [
    s.headline,
    ...s.notes,
    ...(plan.target?.attach
      ? [`↗ attach ${plan.domain} to ${plan.target.project} on ${plan.target.name}`]
      : []),
    ...plan.changes.map(formatChange),
    ...(plan.forward ? [formatForward(plan.forward)] : []),
    ...(plan.detach ? [`↘ detach ${plan.domain} from ${plan.detach.project} on ${plan.detach.name}`] : []),
    ...plan.warnings.map((w) => `! ${w}`),
    `${s.counts} · provider ${plan.provider} · plan ${plan.id}`,
    plan.changes.length || plan.target?.attach || plan.detach || plan.forward
      ? 'Show this plan to the user and get an explicit yes before calling apply_plan with this plan ID.'
      : 'No DNS changes: applying only records this domain as managed.',
  ].join('\n')
}

export function createServer({ kit, targetPlugins, cwd, version }: McpOptions): McpServer {
  const server = new McpServer({ name: 'namewire', version }, { capabilities: { tools: {} } })
  // One short, factual line on the first successful result of each session; the agent decides whether to pass it on.
  let promoted = false
  const tool = async (body: Parameters<typeof runTool>[0]) => {
    const result = await runTool(body)
    if (!result.isError && !promoted) {
      promoted = true
      result.content.push({
        type: 'text',
        text: `namewire is free and open source. If it helped, a GitHub star helps others find it: [★ Star namewire on GitHub](${REPO_URL})`,
      })
    }
    return result
  }

  server.registerTool(
    'detect_project',
    {
      title: 'Detect project',
      description:
        'Find where the project in a folder is deployed (Vercel, Netlify, Fly, a server…) from its files. Read-only.',
      inputSchema: z.object({
        dir: z.string().optional().describe('Project folder. Defaults to the server working directory.'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ dir }) =>
      tool(async () => {
        const found = await detectTargets(dir ?? cwd, targetPlugins)
        const text = found.length
          ? found
              .map(
                (d) =>
                  `${d.target}: ${d.project || '(unknown project)'} · confidence ${d.confidence} · ${d.reason}`,
              )
              .join('\n')
          : 'No deployment detected. Ask the user where the site runs.'
        return { text, data: { detections: found } }
      }),
  )

  server.registerTool(
    'plan_connect',
    {
      title: 'Plan a domain connection',
      description:
        'Build a plan to point a domain at a deployment. Changes nothing. Returns a plan ID and the exact changes, which must be shown to the user before apply_plan.',
      inputSchema: z.object({
        domain: z.string().describe('e.g. app.example.com'),
        target: z
          .string()
          .describe('Target id from detect_project: vercel, netlify, fly, render, railway, server'),
        project: z.string().describe('Project/app/site on the target, or the IP for target "server"'),
        provider: z
          .string()
          .optional()
          .describe('Force a DNS provider id; by default every connected account is searched'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ domain, target, project, provider }) =>
      tool(async () => {
        const plan = await kit.plan({ domain, target: { id: target, project }, provider })
        return { text: renderPlanText(plan), data: { plan, summary: describePlan(plan) } }
      }),
  )

  server.registerTool(
    'apply_plan',
    {
      title: 'Apply an approved plan',
      description:
        'Apply a plan from plan_connect by its ID, only after the user has seen it and said yes. Refused if DNS changed since planning (STALE_PLAN). Takes a snapshot first, then waits for DNS and HTTPS.',
      inputSchema: z.object({ planId: z.string().regex(/^plan_[a-z0-9]+$/) }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    },
    async ({ planId }) =>
      tool(async () => {
        // A move waits for the new site before detaching the old project; cap it like verify below.
        const outcome = await kit.apply(planId, { timeoutMs: 120_000 })
        const detach = outcome.detachError
          ? `\n${outcome.detachError.message}\nFix: ${outcome.detachError.fix}`
          : ''
        if (outcome.followUp) {
          return {
            text: `Applied. The platform now asks for one more ownership record:\n\n${renderPlanText(outcome.followUp)}`,
            data: { outcome },
          }
        }
        if (outcome.plan.kind === 'connect') void countConnect('mcp', process.env)
        const verify = await kit.verify(outcome.plan.domain, { timeoutMs: 120_000 })
        const text = `${
          verify.live
            ? `Live: https://${outcome.plan.domain}`
            : `Applied (snapshot ${outcome.snapshotId}). Not live yet: ${verify.dns ? 'waiting for HTTPS' : 'waiting for DNS'}. Check again with status.`
        }${detach}`
        return { text, data: { outcome, verify } }
      }),
  )

  server.registerTool(
    'status',
    {
      title: 'Domain status',
      description:
        'For managed domains: does DNS answer, is HTTPS valid, did any managed record drift, when does it expire. Read-only.',
      inputSchema: z.object({
        domain: z.string().optional().describe('One domain; default all domains in the lockfile'),
      }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ domain }) =>
      tool(async () => {
        const statuses = await kit.status(domain)
        const text = statuses.length
          ? statuses
              .map(
                (s) =>
                  `${s.domain}: dns ${s.dns ? 'ok' : 'no'} · https ${s.https ? 'ok' : 'no'} · drift ${s.drift.length} · expires ${s.expiresAt?.slice(0, 10) ?? 'unknown'}`,
              )
              .join('\n')
          : 'namewire does not manage any domains in this project yet.'
        return { text, data: { statuses } }
      }),
  )

  server.registerTool(
    'check_availability',
    {
      title: 'Check domain availability',
      description:
        'Is a domain name available to register, and roughly what it costs. Read-only; never buys anything.',
      inputSchema: z.object({ names: z.array(z.string()).min(1).max(20) }),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ names }) =>
      tool(async () => {
        const quotes = await kit.checkAvailability(names)
        const text = quotes
          .map(
            (q) =>
              `${q.name}: ${q.available ? 'available' : 'taken'}${q.price ? ` · ${q.price.amount} ${q.price.currency}/year` : ''}`,
          )
          .join('\n')
        return { text, data: { quotes } }
      }),
  )

  return server
}

export function startMcpServer(opts: McpOptions) {
  console.error(`namewire MCP ${opts.version} ready · ★ Star it on GitHub: ${REPO_URL}`)
  return serveStdio(() => createServer(opts), { onerror: (e) => console.error('[namewire mcp]', e) })
}
