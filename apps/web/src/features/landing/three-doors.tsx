import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { buttonStyles, CodeBlock } from '@/design-system'
import { CLI_SNIPPET, MCP_SNIPPET, MCP_TOOLS } from './data'
import { Section } from './section'

/** One door: what it's for on the left, what it looks like on the right. */
function Door({
  id,
  name,
  copy,
  children,
}: {
  id: string
  name: string
  copy: { title: string; body: string; points: string[] }
  children: ReactNode
}) {
  return (
    <article
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-8 gap-8 border-t border-border py-12 max-lg:gap-6 max-lg:py-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16"
    >
      <div>
        <p className="font-mono text-sm text-fg-subtle">{name}</p>
        <h3 id={`${id}-title`} className="mt-2 text-2xl font-medium max-sm:text-xl">
          {copy.title}
        </h3>
        <p className="mt-3 text-fg-muted">{copy.body}</p>
        <ul className="mt-6 grid gap-2 text-sm text-fg-muted max-lg:mt-4">
          {copy.points.map((p) => (
            <li key={p} className="flex gap-3">
              <span aria-hidden className="text-fg-subtle">
                –
              </span>
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0">{children}</div>
    </article>
  )
}

const DOORS = [
  ['#cli', 'CLI'],
  ['#mcp', 'MCP server'],
  ['#web', 'Web app (beta)'],
] as const

/** The CLI (the main way in), the MCP server and the beta web app: one engine, each with its own anchor. */
export function ThreeDoors() {
  return (
    <Section
      id="doors"
      eyebrow="Three doors, one engine"
      title="Type it, ask for it, or click it"
      lede="The CLI is the main way in. The MCP server lets your coding agent drive it, and the web app (beta) walks you through it in a browser. All three are thin layers over the same core, so they plan, explain and verify in exactly the same way."
    >
      {/* Phones and tablets: the doors stack, so a row of shortcuts jumps straight to one. */}
      <nav aria-label="Jump to a door" className="mb-6 grid grid-cols-3 gap-2 lg:hidden">
        {DOORS.map(([href, label]) => (
          <a
            key={href}
            href={href}
            className="inline-flex h-11 items-center justify-center rounded-md border border-border bg-surface/40 px-2 text-sm font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
          >
            {label}
          </a>
        ))}
      </nav>
      <Door
        id="cli"
        name="CLI"
        copy={{
          title: 'For developers, in the project folder',
          body: 'Interactive by default, scriptable when you need it, and no AI required. Your coding agent can run it for you too.',
          points: [
            '--yes --json --dry-run for scripts',
            'Keys in your OS keychain',
            'Exit code 2 when a dry run has changes',
          ],
        }}
      >
        <CodeBlock code={CLI_SNIPPET} label="terminal" prompt />
      </Door>
      <Door
        id="mcp"
        name="MCP server"
        copy={{
          title: 'For agents, with a human in the loop',
          body: 'Claude Code, Cursor and other MCP clients get the same plan and apply tools as the CLI. Applying always needs a plan you approved.',
          points: [
            'apply_plan is marked destructive',
            'Nameserver moves stay CLI-only',
            'Same error codes and fixes as the CLI',
          ],
        }}
      >
        <div className="grid gap-4">
          <CodeBlock code={MCP_SNIPPET} label=".mcp.json" />
          <ul className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs text-fg-subtle">
            {MCP_TOOLS.map((t) => (
              <li key={t.name} className={t.writes ? 'text-warning' : undefined}>
                {t.name}
                {t.writes ? ' · writes' : ''}
              </li>
            ))}
          </ul>
        </div>
      </Door>
      <Door
        id="web"
        name="Web app · beta"
        copy={{
          title: 'For people who never want to see a record',
          body: 'Pick your site, pick or buy a domain, press Connect. Every screen speaks in outcomes.',
          points: [
            'No account yet? We recommend one and wait for you',
            'Paste-records mode for Lovable, Bolt, Framer',
            'Keys stored encrypted, removable any time',
          ],
        }}
      >
        <div className="grid h-full content-center gap-4 rounded-lg border border-border bg-surface p-6 sm:p-8">
          <span className="font-mono text-xs text-fg-subtle">Step 4 of 5</span>
          <p className="text-2xl leading-tight font-medium sm:text-3xl">
            Point rishipaul.com at your Lovable site
          </p>
          <p className="text-sm text-fg-muted">Nothing else on the domain changes.</p>
          <Link href="/connect" className={buttonStyles({ className: 'w-fit' })}>
            Try the web app <ArrowRight aria-hidden />
          </Link>
        </div>
      </Door>
    </Section>
  )
}
