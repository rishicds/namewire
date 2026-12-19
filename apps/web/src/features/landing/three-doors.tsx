import { ArrowRight, Bot, MonitorSmartphone, Terminal as TerminalIcon } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Badge, buttonStyles, CodeBlock, Tabs } from '@/design-system'
import { CLI_SNIPPET, MCP_SNIPPET, MCP_TOOLS } from './data'
import { Em, Section } from './section'

function Panel({
  copy,
  children,
}: {
  copy: { title: string; body: string; points: string[] }
  children: ReactNode
}) {
  return (
    <div className="grid gap-8 rounded-2xl border border-border bg-surface p-6 sm:p-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div>
        <h3 className="text-2xl font-semibold tracking-tight">{copy.title}</h3>
        <p className="mt-3 text-fg-muted">{copy.body}</p>
        <ul className="mt-6 grid gap-2 text-sm">
          {copy.points.map((p) => (
            <li key={p} className="flex gap-2">
              <span aria-hidden className="text-accent">
                →
              </span>{' '}
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function ThreeDoors() {
  return (
    <Section
      id="doors"
      eyebrow="Three doors, one engine"
      title={
        <>
          Click it, type it, or <Em>ask</Em> for it
        </>
      }
      lede="The web app, the CLI and the MCP server are thin layers over the same core library, so they plan, explain and verify in exactly the same way."
    >
      <Tabs
        label="Ways to use namewire"
        defaultId="cli"
        items={[
          {
            id: 'web',
            label: (
              <>
                <MonitorSmartphone aria-hidden className="size-4" /> Web app
              </>
            ),
            content: (
              <Panel
                copy={{
                  title: 'For people who never want to see a record',
                  body: 'Pick your site, pick or buy a domain, press Connect. Every screen speaks in outcomes.',
                  points: [
                    'No account yet? We recommend one and wait for you',
                    'Paste-records mode for Lovable, Bolt, Framer',
                    'An email when it’s live',
                  ],
                }}
              >
                <div className="grid h-full content-center gap-4 rounded-xl border border-border bg-bg-subtle p-6">
                  <span className="font-mono text-xs text-accent">Step 4 of 5</span>
                  <p className="font-serif text-3xl leading-tight italic">
                    Point priyasbakes.com at your Lovable site.
                  </p>
                  <p className="text-sm text-fg-muted">Nothing else on the domain changes.</p>
                  <Link href="/connect" className={buttonStyles({ className: 'w-fit' })}>
                    Try the flow <ArrowRight aria-hidden />
                  </Link>
                </div>
              </Panel>
            ),
          },
          {
            id: 'cli',
            label: (
              <>
                <TerminalIcon aria-hidden className="size-4" /> CLI
              </>
            ),
            content: (
              <Panel
                copy={{
                  title: 'For developers, in the project folder',
                  body: 'Interactive by default, scriptable when you need it. Works fully offline from any AI.',
                  points: [
                    '--yes --json --dry-run for scripts',
                    'Keys in your OS keychain',
                    'Exit code 2 when a dry run has changes',
                  ],
                }}
              >
                <CodeBlock code={CLI_SNIPPET} label="terminal" prompt />
              </Panel>
            ),
          },
          {
            id: 'mcp',
            label: (
              <>
                <Bot aria-hidden className="size-4" /> MCP
              </>
            ),
            content: (
              <Panel
                copy={{
                  title: 'For agents, with a human in the loop',
                  body: 'Claude Code and other MCP clients get the same plan and apply tools. Applying always needs a plan you approved.',
                  points: [
                    'apply_plan is marked destructive',
                    'Nameserver moves stay CLI-only',
                    'Same error codes and fixes as the CLI',
                  ],
                }}
              >
                <div className="grid gap-3">
                  <CodeBlock code={MCP_SNIPPET} label=".mcp.json" />
                  <ul className="flex flex-wrap gap-2">
                    {MCP_TOOLS.map((t) => (
                      <li key={t.name}>
                        <Badge tone={t.writes ? 'warning' : 'neutral'}>
                          {t.name}
                          {t.writes ? ' · writes' : ''}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              </Panel>
            ),
          },
        ]}
      />
    </Section>
  )
}
