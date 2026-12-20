import { ERROR_FIXES, type ErrorCode } from '@rishicds/namewire-core'
import { Link2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge, CodeBlock, cn } from '@/design-system'
import { MCP_SNIPPET } from '@/features/landing/data'
import { REPO_URL } from '@/lib/site'
import {
  COMMANDS,
  type Command,
  ENV_VARS,
  ERROR_WHEN,
  EXIT_CODES,
  GAPS,
  MCP_TOOL_DOCS,
  PLUGINS,
  type PluginDoc,
} from './data'

// ── Building blocks ─────────────────────────────────────────────────────────

function Anchor({ id, label }: { id: string; label: string }) {
  return (
    <a
      href={`#${id}`}
      aria-label={`Link to ${label}`}
      className="ml-2 inline-flex align-middle text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
    >
      <Link2 aria-hidden className="size-[0.7em]" />
    </a>
  )
}

function H2({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="group scroll-mt-24 text-display-sm font-medium">
      {children}
      <Anchor id={id} label={children} />
    </h2>
  )
}

function H3({ id, children, mono }: { id: string; children: string; mono?: boolean }) {
  return (
    <h3 id={id} className={cn('group mt-14 scroll-mt-24 text-xl font-medium', mono && 'font-mono text-lg')}>
      {children}
      <Anchor id={id} label={children} />
    </h3>
  )
}

function Section({
  id,
  title,
  lede,
  children,
}: {
  id: string
  title: string
  lede?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="border-t border-border py-14 first:border-t-0 first:pt-0">
      <H2 id={id}>{title}</H2>
      {lede ? <p className="mt-4 max-w-[70ch] text-lg text-fg-muted">{lede}</p> : null}
      <div className="mt-8">{children}</div>
    </section>
  )
}

function P({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('mt-4 max-w-[70ch] leading-7 text-fg-muted first:mt-0', className)}>{children}</p>
}

const Strong = ({ children }: { children: ReactNode }) => (
  <strong className="font-medium text-fg">{children}</strong>
)

/** Inline code. */
function C({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-xs border border-border bg-surface px-1 py-px font-mono text-[0.85em] text-fg [overflow-wrap:anywhere]">
      {children}
    </code>
  )
}

function List({ items, ordered }: { items: ReactNode[]; ordered?: boolean }) {
  const Tag = ordered ? 'ol' : 'ul'
  return (
    <Tag className="mt-4 grid max-w-[70ch] gap-2 text-fg-muted first:mt-0">
      {items.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static copy, never reordered
        <li key={i} className="flex min-w-0 gap-3 leading-7">
          {ordered ? (
            <span aria-hidden className="w-4 shrink-0 font-mono text-sm leading-7 text-fg-subtle">
              {i + 1}
            </span>
          ) : (
            <span aria-hidden className="mt-3 size-1 shrink-0 rounded-full bg-fg-subtle" />
          )}
          <span className="min-w-0 [overflow-wrap:anywhere]">{item}</span>
        </li>
      ))}
    </Tag>
  )
}

/** Wide tables scroll sideways on small screens instead of squeezing the text. */
function Table({ head, rows, className }: { head: string[]; rows: ReactNode[][]; className?: string }) {
  return (
    <div className={cn('mt-6 overflow-x-auto rounded-lg border border-border', className)}>
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-bg-subtle">
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium text-fg-muted">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static rows, never reordered
            <tr key={r} className="border-b border-border align-top last:border-b-0">
              {row.map((cell, c) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed columns
                <td key={c} className={cn('px-4 py-3 leading-6 text-fg-muted', c === 0 && 'text-fg')}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="mt-6 max-w-[70ch] rounded-lg border border-accent-line bg-accent-soft p-4">
      <p className="text-sm font-medium text-fg">{title}</p>
      <div className="mt-1.5 text-sm leading-6 text-fg-muted">{children}</div>
    </aside>
  )
}

function Shell({ code, label = 'terminal' }: { code: string; label?: string }) {
  return <CodeBlock code={code} label={label} prompt className="mt-4 max-w-3xl" />
}

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    href={href}
    className="text-fg underline decoration-border-strong underline-offset-4 hover:decoration-fg"
  >
    {children}
  </a>
)

// ── Sections ────────────────────────────────────────────────────────────────

function Install() {
  return (
    <Section
      id="install"
      title="Install"
      lede="namewire runs on your machine. Keys stay in your OS keychain and are only sent to the service they belong to."
    >
      <P>
        You need <Strong>Node.js 22 or newer</Strong>. Project settings in <C>domains.config.ts</C> are read
        with Node’s built-in TypeScript support, which needs Node 22.18 or newer.
      </P>
      <Note title="Pre-release: not on npm yet">
        Until the first release, run it from a clone: <C>pnpm install && pnpm namewire connect</C>. The npm,
        pnpm and bun commands further down are how it will install once it is published.
      </Note>
      <Shell
        label="from a clone, today"
        code={`git clone ${REPO_URL}
cd namewire
pnpm install
pnpm namewire --help`}
      />
      <P>
        <C>pnpm namewire</C> works on the clone’s own folder. To use it on one of your projects, run the entry
        file from that project’s folder:
      </P>
      <Shell code="node --conditions=@namewire/source /path/to/namewire/packages/cli/src/bin.ts connect" />
      <P className="mt-8">Once published, run it without installing:</P>
      <Shell code="npx namewire connect" />
      <P>Or install it globally with your package manager:</P>
      <Shell
        code={`npm install -g namewire
pnpm add -g namewire
bun add -g namewire`}
      />
    </Section>
  )
}

function Quickstart() {
  return (
    <Section
      id="quickstart"
      title="Quickstart"
      lede="Your first domain in about a minute, then the same thing in a script."
    >
      <P>
        <Strong>Interactive.</Strong> Connect your accounts once per machine. Then run <C>connect</C> in any
        deployed project: it finds where the site runs, suggests a domain, shows the plan and waits for your
        yes.
      </P>
      <Shell
        code={`namewire login                  # where your domain lives, then where your site runs
namewire set-base rishipaul.com  # optional: new projects are offered <project>.rishipaul.com
namewire connect`}
      />
      <P>
        Already live on a domain you set up by hand? Run the same command. The plan says{' '}
        <C>No changes. Adopting app.rishipaul.com.</C> and only records the domain as yours.
      </P>
      <P className="mt-8">
        <Strong>Scripted.</Strong> In CI or any script, keys come from environment variables and nothing
        prompts. Check the plan with <C>--dry-run</C> (exit code 2 means it has changes), then apply with{' '}
        <C>--yes</C>.
      </P>
      <Shell
        label="ci"
        code={`export CLOUDFLARE_API_TOKEN=…
export VERCEL_TOKEN=…
namewire connect app.rishipaul.com --target vercel --project my-app --dry-run
namewire connect app.rishipaul.com --target vercel --project my-app --yes --json`}
      />
      <P>
        With <C>--json</C>, stdout gets <C>{'{ plan, applied, outcome, verify }'}</C>. A failure prints{' '}
        <C>{'{ error: { code, message, fix } }'}</C> and exits with 1.
      </P>
    </Section>
  )
}

const PLAN_EXAMPLE = `Point app.rishipaul.com at your Vercel site.
Adds app.rishipaul.com to my-app on Vercel.
Nothing else on the domain changes.

↗ attach app.rishipaul.com to my-app on Vercel
+ CNAME app.rishipaul.com → 4f2a.vercel-dns-017.com

create 1 · update 0 · delete 0 · at Cloudflare · plan_3f9c2a71b0d4`

function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      title="How it works"
      lede="Every command takes the same path: detect, discover, plan, your yes, apply, verify. New and already-connected domains share it."
    >
      <List
        items={[
          <>
            A <Strong>Plan</Strong> is the exact list of changes for one domain, built by comparing what is
            live with what your site needs. Nothing changes DNS except applying a plan you approved.
          </>,
          <>
            <Strong>Managed records</Strong> are the ones namewire created or adopted, listed per domain in
            the <Strong>Lockfile</Strong>, <C>namewire.lock</C> in your project folder. Only managed records
            are ever updated or deleted.
          </>,
          <>
            Connecting a name takes ownership of the records that decide where that name points. Replacing one
            namewire didn’t create is a <Strong>Takeover</Strong>: allowed, and always flagged in the plan.
          </>,
          <>
            A domain that is already set up correctly is <Strong>adopted</Strong>: recorded as managed with
            zero changes, so it needs no yes.
          </>,
          <>
            Before every apply, a <Strong>Snapshot</Strong> of the whole zone is saved. <C>namewire undo</C>{' '}
            puts it back through the same show-then-yes flow.
          </>,
          <>
            A managed record edited or removed by hand later is <Strong>Drift</Strong>. <C>status</C> reports
            it; nothing is reverted until you approve a new plan.
          </>,
          <>
            <Strong>Verify</Strong> asks the domain’s own nameservers (not a cached resolver), then the
            platform’s certificate, then the site over HTTPS.
          </>,
          <>
            If DNS changes between planning and applying, the plan is <Strong>stale</Strong> and is refused.
            Make a new one.
          </>,
        ]}
      />
      <P className="mt-8">This is what a plan looks like in the CLI:</P>
      <CodeBlock code={PLAN_EXAMPLE} label="plan" className="mt-4 max-w-3xl" />
    </Section>
  )
}

function CommandRef({ cmd }: { cmd: Command }) {
  return (
    <div>
      <H3 id={`cli-${cmd.name}`} mono>{`namewire ${cmd.name}`}</H3>
      <P className="mt-3">{cmd.purpose}</P>
      <CodeBlock code={cmd.usage} label="usage" className="mt-4 max-w-3xl" />
      {cmd.args.length ? (
        <Table
          head={['Argument or flag', 'Type', 'Default', 'Description']}
          rows={cmd.args.map((a) => [
            <code key="n" className="font-mono text-[0.8rem] whitespace-nowrap">
              {a.name}
            </code>,
            <span key="t" className="font-mono text-xs">
              {a.type}
            </span>,
            a.default,
            a.description,
          ])}
        />
      ) : null}
      <div className="mt-6 grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4">
        {cmd.examples.map((ex) => (
          <div key={ex.code}>
            <p className="text-sm text-fg-subtle">{ex.caption}</p>
            <CodeBlock code={ex.code} label="terminal" prompt className="mt-2" />
          </div>
        ))}
      </div>
      <dl className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border p-4">
          <dt className="text-sm font-medium text-fg">What it changes</dt>
          <dd className="mt-1.5 text-sm leading-6 text-fg-muted">{cmd.changes}</dd>
        </div>
        <div className="rounded-lg border border-border p-4">
          <dt className="text-sm font-medium text-fg">What it never touches</dt>
          <dd className="mt-1.5 text-sm leading-6 text-fg-muted">{cmd.never}</dd>
        </div>
      </dl>
      {cmd.notes.length ? <List items={cmd.notes} /> : null}
    </div>
  )
}

function Cli() {
  return (
    <Section
      id="cli"
      title="CLI reference"
      lede={`${COMMANDS.length} commands. Every one that changes DNS shows the plan first and waits for a yes.`}
    >
      <H3 id="cli-global">Global behaviour</H3>
      <List
        items={[
          <>
            <Strong>Interactive or scripted.</Strong> namewire asks questions when stdin and stdout are both a
            terminal, <C>--json</C> is off and <C>CI</C> isn’t <C>true</C>. Otherwise it never prompts: what
            it would ask must come from a flag, <C>domains.config.ts</C> or an environment variable, or it
            stops and names the flag to pass.
          </>,
          <>
            <C>--yes</C> applies without asking. In a script, a plan that changes DNS stops without it:{' '}
            <C>This plan changes DNS and needs a yes.</C> Adopting needs no yes.
          </>,
          <>
            <C>--dry-run</C> prints the plan and stops. Exit code 2 when the plan has changes, 0 when it has
            none.
          </>,
          <>
            <C>--json</C> prints one JSON document on stdout and nothing else there. Errors become{' '}
            <C>{'{ "error": { code, message, fix, details } }'}</C>.
          </>,
          <>
            After interactive runs, one line on stderr asks for a GitHub star. Never with <C>--json</C>, in{' '}
            <C>mcp</C> or in CI; <C>NAMEWIRE_NO_PROMO=1</C> turns it off.
          </>,
        ]}
      />
      <Table
        head={['Exit code', 'Meaning']}
        rows={EXIT_CODES.map(([code, meaning]) => [<C key="c">{code}</C>, meaning])}
      />
      {COMMANDS.map((cmd) => (
        <CommandRef key={cmd.name} cmd={cmd} />
      ))}
    </Section>
  )
}

function PluginRef({ p }: { p: PluginDoc }) {
  return (
    <div>
      <H3 id={`plugin-${p.id}`}>{p.name}</H3>
      <P className="mt-3">{p.what}</P>
      <Table
        head={['', p.kind === 'provider' ? 'DNS provider' : 'Deploy target']}
        className="max-w-3xl"
        rows={[
          ['Service id', <C key="id">{p.id}</C>],
          [
            'Where to get a key',
            p.tokenUrl ? (
              <Ext key="u" href={p.tokenUrl}>
                {p.tokenUrl.replace(/^https:\/\//, '')}
              </Ext>
            ) : (
              'No key needed'
            ),
          ],
          ['Permissions', p.scopes.length ? <List key="s" items={p.scopes} /> : 'None'],
          [
            'Keys and environment variables',
            p.credentials.length ? (
              <span key="e" className="grid gap-1.5">
                {p.credentials.map((c) => (
                  <span key={c.env}>
                    {c.label}
                    {c.optional ? ' (optional)' : ''}: <C>{c.env}</C>
                  </span>
                ))}
              </span>
            ) : (
              'None'
            ),
          ],
          ['What it can do', <List key="c" items={p.capabilities} />],
          ['Good to know', <List key="g" items={p.caveats} />],
        ]}
      />
      <p className="mt-6 text-sm font-medium text-fg">Setup</p>
      <div className="mt-3">
        <List
          ordered
          items={p.setup.map((step) =>
            typeof step === 'string' ? (
              step
            ) : (
              <>
                {step.text}
                <CodeBlock
                  code={step.code}
                  label={step.label}
                  prompt={step.label === 'terminal'}
                  className="mt-3"
                />
              </>
            ),
          )}
        />
      </div>
    </div>
  )
}

function Plugins() {
  const providers = PLUGINS.filter((p) => p.kind === 'provider').length
  const targets = PLUGINS.length - providers
  return (
    <Section
      id="plugins"
      title="Providers and targets"
      lede={
        <>
          A <Strong>Provider</Strong> is where your domain’s settings live. A <Strong>Target</Strong> is where
          your site runs. {providers} providers and {targets} targets are built in.
        </>
      }
    >
      <P>
        Add each with <C>namewire login &lt;id&gt;</C>, or set its environment variables. Tick only the
        permissions listed: namewire needs nothing more.
      </P>
      {PLUGINS.map((p) => (
        <PluginRef key={p.id} p={p} />
      ))}
      <H3 id="plugins-gaps">Known gaps</H3>
      <List items={GAPS} />
    </Section>
  )
}

const CONFIG_EXAMPLE = `// Written by \`namewire connect\` to remember your choices. Only read when a command runs.
export default {
  domain: "app.rishipaul.com",
  provider: "cloudflare",
  target: {
    id: "vercel",
    project: "my-app"
  },
  plugins: ["namewire-provider-example"]
}`

const LOCK_EXAMPLE = `{
  "version": 1,
  "domains": {
    "app.rishipaul.com": {
      "domain": "app.rishipaul.com",
      "zone": "rishipaul.com",
      "provider": "cloudflare",
      "target": { "id": "vercel", "project": "my-app" },
      "records": [
        { "name": "app.rishipaul.com", "type": "CNAME", "content": "4f2a.vercel-dns-017.com", "id": "…" }
      ],
      "updatedAt": "2026-12-20T10:15:30.123Z"
    }
  }
}`

const HOME_LAYOUT = `~/.namewire/                             or $NAMEWIRE_HOME
  config.json                            base domain from set-base
  plans/<plan id>.json                   plans waiting for a yes
  snapshots/<zone>/<snapshot id>.json    the whole zone, before every apply`

function Configuration() {
  return (
    <Section
      id="configuration"
      title="Configuration"
      lede="Three files and a handful of environment variables. You rarely edit any of them by hand."
    >
      <H3 id="config-project">domains.config.ts</H3>
      <P className="mt-3">
        This project’s choices, in the project folder. <C>connect</C> writes it after each successful apply
        and keeps your <C>plugins</C> list; <C>move</C> updates it. Commands read it for defaults, so in that
        folder <C>namewire disconnect</C> or <C>namewire undo</C> needs no domain.
      </P>
      <Table
        head={['Field', 'Type', 'Meaning']}
        rows={[
          [<C key="d">domain</C>, 'string', 'The domain this project is connected to.'],
          [<C key="p">provider</C>, 'string', 'The provider id that holds the domain.'],
          [
            <C key="t">target</C>,
            '{ id, project }',
            'Where the site runs. connect uses it instead of detecting again.',
          ],
          [
            <C key="pl">plugins</C>,
            'string[]',
            'npm packages that default-export a namewire provider or target, loaded next to the built-in ones.',
          ],
        ]}
      />
      <CodeBlock code={CONFIG_EXAMPLE} label="domains.config.ts" className="mt-4 max-w-3xl" />

      <H3 id="config-global">Machine config</H3>
      <P className="mt-3">
        <C>~/.namewire/config.json</C> holds one setting today, the base domain from <C>set-base</C>:{' '}
        <C>{'{ "base": "rishipaul.com" }'}</C>.
      </P>

      <H3 id="config-lock">namewire.lock</H3>
      <P className="mt-3">
        The lockfile, in the project folder: the managed records per domain. Commit it or not, your choice. It
        is written atomically, with domains in a stable order so diffs stay small.
      </P>
      <CodeBlock code={LOCK_EXAMPLE} label="namewire.lock" className="mt-4 max-w-3xl" />

      <H3 id="config-home">NAMEWIRE_HOME</H3>
      <P className="mt-3">
        Machine-wide state. Set <C>NAMEWIRE_HOME</C> to keep it somewhere else.
      </P>
      <CodeBlock code={HOME_LAYOUT} label="layout" className="mt-4 max-w-3xl" />

      <H3 id="config-env">Environment variables</H3>
      <P className="mt-3">
        Keys from environment variables win over the keychain. A service counts as connected once all its
        required variables are set. Every command also loads <C>.env</C> from the folder it runs in (where{' '}
        <C>login --env</C> saves keys); a variable already set in the environment wins.
      </P>
      <Table
        head={['Variable', 'What it does']}
        rows={ENV_VARS.map(([name, what]) => [<C key="n">{name}</C>, what])}
      />
    </Section>
  )
}

function Mcp() {
  return (
    <Section
      id="mcp"
      title="MCP server"
      lede="Let an AI agent connect domains for you. It can look and plan on its own; every change waits for your yes."
    >
      <P>
        <Strong>Claude Code</Strong>, from your project folder:
      </P>
      <Shell code="claude mcp add namewire -- npx namewire mcp" />
      <P>
        <Strong>Any other client</Strong>, such as Cursor: add this to <C>.mcp.json</C> or the client’s MCP
        config.
      </P>
      <CodeBlock code={MCP_SNIPPET} label=".mcp.json" className="mt-4 max-w-3xl" />
      <P>
        The server works on the folder the client starts it in, with the keys you added through{' '}
        <C>namewire login</C> or environment variables.
      </P>
      <Table
        head={['Tool', 'Inputs', 'What it does', 'Writes']}
        rows={MCP_TOOL_DOCS.map((t) => [
          <C key="n">{t.name}</C>,
          <span key="i" className="font-mono text-xs leading-5">
            {t.inputs}
          </span>,
          t.does,
          t.writes ? (
            <Badge key="w" tone="warning">
              Yes
            </Badge>
          ) : (
            <Badge key="w">No</Badge>
          ),
        ])}
      />
      <H3 id="mcp-safety">Safety model</H3>
      <List
        items={[
          <>
            <C>plan_connect</C> changes nothing. It returns a plan ID and the exact changes, with an
            instruction to show you the plan and get an explicit yes.
          </>,
          <>
            <C>apply_plan</C> takes only that plan ID and is marked destructive, so your client asks you
            before it runs. It re-reads DNS and refuses a stale plan.
          </>,
          'Nameserver changes, transfers, migrations and registration are never offered to agents.',
          'Errors come back as tool results with the same code and fix the CLI prints.',
        ]}
      />
    </Section>
  )
}

function WebApp() {
  return (
    <Section
      id="web-app"
      title="Web app (beta)"
      lede="A guided flow for people who have never heard of DNS. Sign in with Google or an emailed code."
    >
      <P>
        Five plain-language steps: <em>Your site</em>, <em>Your domain</em>, <em>Connect</em>, <em>Review</em>{' '}
        and <em>Go live</em>. Typing a domain looks it up in the public registry, so you see right away
        whether it is taken and which company manages it; without one, it suggests names to buy. The plan on
        the Review step is built with the same rules as the CLI.
      </P>
      <P>
        With a key from your domain company, the Review step reads your live settings first, so it shows
        exactly what changes, and the same safety rules as the CLI apply: nothing moves until you press
        Connect, a snapshot is saved first, and a plan whose settings changed meanwhile is refused. Companies
        without a key yet get step-by-step mode: we show what to add and check it as you go.
      </P>
      <Note title="Your keys">
        Keys are tested when you paste them, stored encrypted with a key unique to your account, and never
        sent back to your browser. Remove any of them on <C>/connections</C>.
      </Note>
      <P className="mt-6">
        <Ext href="/connect">Open the web app</Ext>
      </P>
    </Section>
  )
}

const SITUATIONS: [string, ReactNode][] = [
  [
    'Porkbun says API access is off',
    <>
      Porkbun lets the API touch only domains opted in to it, even for reads. At porkbun.com open Domain
      Management, click Details on the domain and turn on API Access, or use “Opt In All Domains”. Then run
      the command again.
    </>,
  ],
  [
    'The key only works from certain IPs',
    <>
      The key is limited to an IP allow-list (<C>IP_NOT_WHITELISTED</C>). Add this machine’s IP to the key, or
      create a new key. CI runners often get a new IP on every run.
    </>,
  ],
  [
    'A CAA record blocks the certificate',
    <>
      Your domain only allows certain certificate authorities, and the platform’s isn’t one of them. namewire
      stops before applying and prints the exact record to add, such as <C>CAA 0 issue "letsencrypt.org"</C>.
      Add it at your DNS host and run the command again.
    </>,
  ],
  [
    'The plan went stale',
    <>
      DNS changed after the plan was made (<C>STALE_PLAN</C>), so nothing was applied. Run the command again
      for a fresh plan, and read it again.
    </>,
  ],
  [
    'A script stops with “needs a yes”',
    <>
      Without a terminal, a plan that changes DNS needs <C>--yes</C>. Review it with <C>--dry-run</C> first.
    </>,
  ],
  [
    'The root domain can’t point there',
    <>
      Some hosts can’t point the root domain (<C>rishipaul.com</C>) at another name. Use{' '}
      <C>www.rishipaul.com</C> and redirect the root, or move DNS to a host that can (Cloudflare does).
    </>,
  ],
  [
    'The domain is on another project',
    <>
      namewire never takes a domain from another project. Remove it there first, or connect that project
      instead.
    </>,
  ],
  [
    'The keychain isn’t available',
    <>
      Some servers and containers have no OS keychain. Set the environment variables instead, or use{' '}
      <C>namewire login &lt;service&gt; --env</C>: namewire reads that <C>.env</C> on every run in the same
      folder. Keep it out of git.
    </>,
  ],
]

function Troubleshooting() {
  const codes = Object.keys(ERROR_FIXES) as ErrorCode[]
  return (
    <Section
      id="troubleshooting"
      title="Troubleshooting"
      lede={
        <>
          Every error has a code and a fix in plain words. <C>namewire doctor</C> checks every connected
          account at once.
        </>
      }
    >
      <div className="grid max-w-3xl gap-3">
        {SITUATIONS.map(([title, body]) => (
          <div key={title} className="rounded-lg border border-border p-4">
            <p className="font-medium text-fg">{title}</p>
            <p className="mt-1.5 text-sm leading-6 text-fg-muted">{body}</p>
          </div>
        ))}
      </div>
      <H3 id="troubleshooting-codes">Error codes</H3>
      <P className="mt-3">
        The fix shown here is the default. Many errors carry a more specific one, such as the exact record to
        add.
      </P>
      <Table
        head={['Code', 'When you see it', 'Fix']}
        rows={codes.map((code) => [<C key="c">{code}</C>, ERROR_WHEN[code], ERROR_FIXES[code]])}
      />
    </Section>
  )
}

function WritingAPlugin() {
  return (
    <Section
      id="writing-a-plugin"
      title="Writing a plugin"
      lede="Teach namewire a new provider or target with one small package."
    >
      <List
        items={[
          <>
            Default-export <C>defineProvider(…)</C> or <C>defineTarget(…)</C> from{' '}
            <C>@rishicds/namewire-core</C>, with an id, a name, the key fields and the page where people
            create a key.
          </>,
          'Map names to full lower-case domain names, and every error to a namewire code with a plain-English fix.',
          'Keep the provider’s own safety switches on. A target’s inspect step must only read: it runs before the yes.',
          'Unit-test it with a fake fetch, then run the shared live contract against a throwaway zone.',
          <>
            Ship it in this repo, or publish it and list it under <C>plugins</C> in <C>domains.config.ts</C>.
          </>,
        ]}
      />
      <P className="mt-6">
        <Ext href={`${REPO_URL}/blob/main/docs/writing-a-plugin.md`}>Read the full guide on GitHub</Ext>
      </P>
    </Section>
  )
}

function Contribute() {
  const blob = (path: string) => `${REPO_URL}/blob/main/${path}`
  return (
    <Section
      id="contribute"
      title="Contribute"
      lede="namewire is MIT licensed and built in the open. If it saved you an afternoon of DNS, help it save someone else theirs."
    >
      <P>The contributions that help most right now:</P>
      <List
        items={[
          <>
            <Strong>A new DNS provider or platform.</Strong> Usually one small package.{' '}
            <Ext href={blob('docs/writing-a-plugin.md')}>The plugin guide</Ext> walks through it.
          </>,
          <>
            <Strong>Testing a provider against a real account.</Strong> The live contract tests run nightly
            against throwaway domains, and need maintainers who hold an account there.
          </>,
          <>
            <Strong>Docs fixes.</Strong> Provider dashboards change. If a “where to click” step here is wrong,
            a fix is very welcome.
          </>,
          <>
            <Strong>A first issue.</Strong> Small, well-scoped tasks are labelled{' '}
            <Ext href={`${REPO_URL}/issues?q=label%3A%22good+first+issue%22`}>good first issue</Ext>.
          </>,
        ]}
      />
      <P className="mt-8">
        <Strong>Your first pull request.</Strong> You need Node 22 or newer and pnpm. Fork the repository,
        then:
      </P>
      <Shell
        code={`git clone <your fork> && cd namewire
pnpm install
pnpm test`}
      />
      <P>
        Make your change with a test that fails without it. Before you open the pull request,{' '}
        <C>pnpm test && pnpm typecheck && pnpm lint</C> must pass, and anything users will notice needs a
        changeset (<C>pnpm changeset</C>). <Ext href={blob('CONTRIBUTING.md')}>CONTRIBUTING.md</Ext> has the
        full checklist and the safety rules reviewers hold every change to. Working with an AI coding agent?
        Point it at <Ext href={blob('AGENTS.md')}>AGENTS.md</Ext>.
      </P>
      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
        <Ext href={`${REPO_URL}/issues`}>Browse open issues</Ext>
        <Ext href={REPO_URL}>Star on GitHub</Ext>
      </div>
    </Section>
  )
}

export function DocsContent() {
  return (
    <>
      <Install />
      <Quickstart />
      <HowItWorks />
      <Cli />
      <Plugins />
      <Configuration />
      <Mcp />
      <WebApp />
      <Troubleshooting />
      <WritingAPlugin />
      <Contribute />
    </>
  )
}
