import { ArrowRight } from 'lucide-react'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import {
  AccentPicker,
  Badge,
  Button,
  Card,
  CodeBlock,
  CopyButton,
  cn,
  Kbd,
  Marquee,
  ModeToggle,
  SpotlightCard,
  Tabs,
  Terminal,
  THEMES,
} from '@/design-system'
import { FieldDemos, LoadingButtonDemo, StepsDemo } from '@/features/design/interactive-demos'

export const metadata: Metadata = {
  title: 'Design system',
  description: 'Tokens, themes and components behind namewire, live.',
}

const COLOR_TOKENS = [
  ['bg', 'Page background'],
  ['bg-subtle', 'Quiet bands, wells'],
  ['surface', 'Cards, inputs'],
  ['surface-2', 'Hover, raised'],
  ['border', 'Hairlines'],
  ['border-strong', 'Inputs, emphasis'],
  ['fg', 'Body text'],
  ['fg-muted', 'Secondary text'],
  ['fg-subtle', 'Hints, captions'],
  ['accent', 'Action, focus, links'],
  ['accent-fg', 'Text on accent'],
  ['accent-2', 'Gradient partner'],
  ['accent-soft', 'Tinted panels'],
  ['accent-line', 'Tinted borders'],
  ['success', 'Done, healthy'],
  ['warning', 'Needs a look'],
  ['danger', 'Errors'],
  ['term-bg', 'Terminal (always dark)'],
] as const

const TYPE = [
  ['text-display-xl', 'Display XL', 'Point any domain'],
  ['text-display', 'Display', 'One engine, three doors'],
  ['text-display-sm', 'Display S', 'Where is your site?'],
  ['text-2xl', '2XL', 'Shows the plan first'],
  ['text-lg', 'LG', 'Nothing else on the domain changes.'],
  ['text-base', 'Base', 'Every change is listed before anything happens.'],
  ['text-sm', 'SM', 'Helper text sits under the control.'],
  ['text-xs font-mono uppercase tracking-[0.18em]', 'Eyebrow', 'How it works'],
] as const

const RADII = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'] as const
const SHADOWS = ['xs', 'sm', 'md', 'lg', 'glow'] as const
const SPACING = [1, 2, 3, 4, 6, 8, 12, 16, 24] as const
const DURATIONS = [
  ['--duration-fast', '140ms', 'Hovers, toggles'],
  ['--duration-base', '240ms', 'State changes'],
  ['--duration-slow', '480ms', 'Reveals, rails'],
] as const
const EASINGS = [
  ['--ease-out-expo', 'ease-(--ease-out-expo)', 'Entrances: fast start, soft landing'],
  ['--ease-in-out-quart', 'ease-(--ease-in-out-quart)', 'Moves between two states'],
  ['--ease-spring', 'ease-(--ease-spring)', 'Playful confirmations (overshoots)'],
] as const

function Block({
  id,
  title,
  lede,
  children,
}: {
  id: string
  title: string
  lede?: string
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-24 border-t border-border py-16">
      <h2 id={`${id}-t`} className="text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      {lede ? <p className="mt-2 max-w-2xl text-fg-muted">{lede}</p> : null}
      <div className="mt-8">{children}</div>
    </section>
  )
}

function Specimen({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('grid gap-3', className)}>
      <p className="font-mono text-xs text-fg-subtle">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

const NAV = [
  ['themes', 'Themes'],
  ['color', 'Color'],
  ['type', 'Type'],
  ['space', 'Space, radius, shadow'],
  ['motion', 'Motion'],
  ['components', 'Components'],
] as const

export default function DesignPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-16 pb-24">
      <header className="max-w-3xl">
        <p className="font-mono text-xs tracking-[0.18em] text-accent uppercase">Design system</p>
        <h1 className="mt-4 text-display font-semibold">
          Terminal meets <em className="font-serif font-normal italic">editorial</em>
        </h1>
        <p className="mt-5 text-lg text-fg-muted">
          Every color is an OKLCH token in one file. Two modes, four accents, and every component below reads
          only semantic tokens, so it works in all eight combinations. Try the switcher in the header.
        </p>
        <div className="mt-6 flex items-center gap-2">
          <AccentPicker />
          <ModeToggle />
          <span className="text-sm text-fg-subtle">← same controls as the header</span>
        </div>
        <nav aria-label="On this page" className="mt-10">
          <ul className="flex flex-wrap gap-2">
            {NAV.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="rounded-full border border-border px-3 py-1.5 text-sm text-fg-muted hover:border-border-strong hover:text-fg"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="mt-12">
        <Block
          id="themes"
          title="Themes"
          lede="Each card is a nested scope with its own data-theme and data-mode. Same markup, eight looks."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {THEMES.flatMap((t) =>
              (['light', 'dark'] as const).map((mode) => (
                <div
                  key={`${t.id}-${mode}`}
                  data-theme={t.id}
                  data-mode={mode}
                  className="grid gap-4 rounded-xl border border-border bg-bg p-4 text-fg"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{t.label}</span>
                    <span className="font-mono text-xs text-fg-subtle">{mode}</span>
                  </div>
                  <div className="flex gap-1.5">
                    {['bg-accent', 'bg-accent-2', 'bg-accent-soft', 'bg-surface-2', 'bg-fg'].map((c) => (
                      <span key={c} className={cn('size-6 rounded-full ring-1 ring-border', c)} />
                    ))}
                  </div>
                  <div className="rounded-lg border border-border bg-surface p-3">
                    <p className="text-sm">Point shop.com at your site.</p>
                    <p className="text-xs text-fg-muted">Nothing else changes.</p>
                    <div className="mt-3 flex items-center gap-2">
                      <Button size="sm">Connect</Button>
                      <Badge tone="accent">v1</Badge>
                    </div>
                  </div>
                </div>
              )),
            )}
          </div>
          <CodeBlock
            className="mt-6"
            label="add a theme: tokens.css"
            code={`[data-theme='tide'] {\n  --accent-h: 230;   /* hue, 0–360 */\n  --accent-c: 0.17;  /* chroma */\n  --accent-2-h: 190;\n  --neutral-h: 230;\n  --neutral-c: 0.01;\n}`}
          />
        </Block>

        <Block
          id="color"
          title="Color"
          lede="Semantic tokens, shown in the current theme and mode. Utilities: bg-*, text-*, border-*."
        >
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {COLOR_TOKENS.map(([name, use]) => (
              <li
                key={name}
                className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3"
              >
                <span
                  className="size-11 shrink-0 rounded-md ring-1 ring-border"
                  style={{ background: `var(--${name})` }}
                />
                <span className="min-w-0">
                  <code className="block font-mono text-sm">--{name}</code>
                  <span className="block text-xs text-fg-subtle">{use}</span>
                </span>
              </li>
            ))}
          </ul>
        </Block>

        <Block
          id="type"
          title="Type"
          lede="Geist Sans for interface, Geist Mono for anything a machine reads, Instrument Serif italic for one word per headline."
        >
          <div className="grid gap-6">
            {TYPE.map(([cls, label, sample]) => (
              <div
                key={label}
                className="grid items-baseline gap-2 border-b border-border pb-6 md:grid-cols-[8rem_minmax(0,1fr)]"
              >
                <span className="font-mono text-xs text-fg-subtle">{label}</span>
                <span className={cn(cls, cls.startsWith('text-display') && 'font-semibold')}>{sample}</span>
              </div>
            ))}
            <div className="grid items-baseline gap-2 md:grid-cols-[8rem_minmax(0,1fr)]">
              <span className="font-mono text-xs text-fg-subtle">Serif accent</span>
              <span className="text-display-sm font-semibold">
                One <em className="font-serif font-normal italic">yes</em>.
              </span>
            </div>
          </div>
        </Block>

        <Block
          id="space"
          title="Space, radius, shadow"
          lede="Tailwind’s 4px spacing scale; radius and shadow tokens from tokens.css."
        >
          <div className="grid gap-10">
            <Specimen label="spacing (× 4px)">
              {SPACING.map((s) => (
                <div key={s} className="grid justify-items-center gap-2">
                  <span
                    className="block bg-accent"
                    style={{ width: `calc(var(--spacing) * ${s})`, height: `calc(var(--spacing) * ${s})` }}
                  />
                  <span className="font-mono text-xs text-fg-subtle">{s}</span>
                </div>
              ))}
            </Specimen>
            <Specimen label="radius">
              {RADII.map((r) => (
                <div key={r} className="grid justify-items-center gap-2">
                  <span
                    className="block size-16 border border-border-strong bg-surface-2"
                    style={{ borderRadius: `var(--radius-${r})` }}
                  />
                  <span className="font-mono text-xs text-fg-subtle">{r}</span>
                </div>
              ))}
            </Specimen>
            <Specimen label="shadow">
              {SHADOWS.map((s) => (
                <div key={s} className="grid justify-items-center gap-3">
                  <span
                    className="block size-20 rounded-lg bg-surface"
                    style={{ boxShadow: `var(--shadow-${s})` }}
                  />
                  <span className="font-mono text-xs text-fg-subtle">{s}</span>
                </div>
              ))}
            </Specimen>
          </div>
        </Block>

        <Block
          id="motion"
          title="Motion"
          lede="Hover a row to play it. Spatial motion is dropped under reduced motion; color changes stay."
        >
          <div className="grid gap-8 md:grid-cols-2">
            <div className="grid gap-3">
              {DURATIONS.map(([token, value, use]) => (
                <div key={token} className="group rounded-lg border border-border bg-surface p-4">
                  <div className="flex justify-between font-mono text-xs">
                    <span>{token}</span>
                    <span className="text-fg-subtle">{value}</span>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-surface-2">
                    <span
                      className="block size-2 rounded-full bg-accent transition-transform ease-(--ease-out-expo) motion-safe:group-hover:translate-x-[calc(min(20rem,60vw))]"
                      style={{ transitionDuration: `var(${token})` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-fg-subtle">{use}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-3">
              {EASINGS.map(([token, cls, use]) => (
                <div key={token} className="group rounded-lg border border-border bg-surface p-4">
                  <span className="font-mono text-xs">{token}</span>
                  <div className="mt-3 h-2 rounded-full bg-surface-2">
                    <span
                      className={cn(
                        'block size-2 rounded-full bg-accent transition-transform duration-700 motion-safe:group-hover:translate-x-[calc(min(20rem,60vw))]',
                        cls,
                      )}
                    />
                  </div>
                  <p className="mt-2 text-xs text-fg-subtle">{use}</p>
                </div>
              ))}
            </div>
          </div>
        </Block>

        <Block
          id="components"
          title="Components"
          lede="Small, typed, composable. Import from @/design-system."
        >
          <div className="grid gap-12">
            <Specimen label="Button · variants">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
            </Specimen>
            <Specimen label="Button · sizes and states">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">
                Large <ArrowRight aria-hidden />
              </Button>
              <Button disabled>Disabled</Button>
              <LoadingButtonDemo />
            </Specimen>
            <Specimen label="Badge · tones">
              <Badge>neutral</Badge>
              <Badge tone="accent" dot>
                accent
              </Badge>
              <Badge tone="success">success</Badge>
              <Badge tone="warning">warning</Badge>
              <Badge tone="danger">danger</Badge>
            </Specimen>
            <Specimen label="Kbd · CopyButton">
              <span className="text-sm text-fg-muted">
                Press <Kbd>⌘</Kbd> <Kbd>K</Kbd>
              </span>
              <span className="inline-flex items-center rounded-md border border-border pl-3 font-mono text-sm">
                npx namewire{' '}
                <CopyButton value="npx namewire" label="Copy command" className="hover:bg-surface-2" />
              </span>
            </Specimen>
            <div className="grid gap-3">
              <p className="font-mono text-xs text-fg-subtle">Field · Input · Textarea</p>
              <FieldDemos />
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <p className="font-mono text-xs text-fg-subtle md:col-span-3">Card · variants</p>
              <Card className="p-5">default</Card>
              <Card variant="hairline" className="p-5">
                hairline
              </Card>
              <Card variant="plain" className="p-5">
                plain
              </Card>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <p className="font-mono text-xs text-fg-subtle md:col-span-2">
                SpotlightCard · move your pointer
              </p>
              <SpotlightCard className="p-8">
                <p className="font-medium">Shows the plan first</p>
                <p className="mt-1 text-sm text-fg-muted">The glow follows the pointer via CSS variables.</p>
              </SpotlightCard>
              <SpotlightCard className="p-8">
                <p className="font-medium">Never touches records it didn’t create</p>
                <p className="mt-1 text-sm text-fg-muted">Gradient ring appears on hover.</p>
              </SpotlightCard>
            </div>
            <div className="grid gap-3">
              <p className="font-mono text-xs text-fg-subtle">Tabs · arrow keys, Home, End</p>
              <Tabs
                label="Demo tabs"
                items={[
                  {
                    id: 'one',
                    label: 'Web app',
                    content: <p className="text-fg-muted">Plain words, one button.</p>,
                  },
                  {
                    id: 'two',
                    label: 'CLI',
                    content: <p className="text-fg-muted">Interactive, or --yes --json.</p>,
                  },
                  {
                    id: 'three',
                    label: 'MCP',
                    content: <p className="text-fg-muted">Same tools for agents.</p>,
                  },
                ]}
              />
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <p className="font-mono text-xs text-fg-subtle md:col-span-2">Terminal · CodeBlock</p>
              <Terminal title="~/code/my-app">
                <p>
                  <span className="text-term-accent">$</span> npx namewire connect
                </p>
                <p className="text-term-add">+ CNAME app.rishipaul.com → 76a1.vercel-dns-017.com</p>
                <p className="text-term-dim">create 1 · update 0 · delete 0</p>
              </Terminal>
              <CodeBlock code={'{ "command": "npx", "args": ["namewire", "mcp"] }'} label=".mcp.json" />
            </div>
            <div className="grid gap-3">
              <p className="font-mono text-xs text-fg-subtle">Steps · progress rail (click a done step)</p>
              <StepsDemo />
            </div>
            <div className="grid gap-3">
              <p className="font-mono text-xs text-fg-subtle">Marquee · pauses on hover, focus and button</p>
              <Marquee label="demo list" duration={20}>
                {['Cloudflare', 'Porkbun', 'Spaceship', 'Vercel', 'Netlify', 'Fly.io'].map((n) => (
                  <span key={n} className="text-lg font-semibold text-fg-subtle">
                    {n}
                  </span>
                ))}
              </Marquee>
            </div>
          </div>
        </Block>
      </div>
    </div>
  )
}
