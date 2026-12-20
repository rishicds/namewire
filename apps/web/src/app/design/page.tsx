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
  Lottie,
  ModeToggle,
  Tabs,
  Terminal,
  THEMES,
} from '@/design-system'
import live from '@/features/connect/live.lottie.json'
import { FieldDemos, LoadingButtonDemo, StepsDemo } from '@/features/design/interactive-demos'
import detect from '@/features/landing/lottie/detect.lottie.json'
import discover from '@/features/landing/lottie/discover.lottie.json'
import plan from '@/features/landing/lottie/plan.lottie.json'
import plug from '@/features/landing/lottie/plug.lottie.json'
import verify from '@/features/landing/lottie/verify.lottie.json'
import { Mascot, type MascotMood, type MascotPose } from '@/features/site/mascot'

export const metadata: Metadata = {
  title: 'Design system',
  description: 'Tokens, themes and components behind namewire, live.',
  alternates: { canonical: '/design' },
  openGraph: {
    type: 'website',
    siteName: 'namewire',
    locale: 'en_US',
    url: '/design',
    title: 'Design system',
    description: 'Tokens, themes and components behind namewire, live.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Design system',
    description: 'Tokens, themes and components behind namewire, live.',
  },
}

const POSES: MascotPose[] = ['idle', 'wave', 'type', 'shield', 'star', 'celebrate', 'lost']
const MOODS: MascotMood[] = ['happy', 'excited', 'curious', 'focused', 'proud', 'worried', 'sleepy', 'love']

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
  ['accent', 'Mint: live, done, + lines'],
  ['accent-fg', 'Text on accent'],
  ['accent-2', 'Violet: focus, panels'],
  ['accent-line', 'Mint hairline'],
  ['ring', 'Focus ring'],
  ['solid-bg', 'Solid button'],
  ['hairline', 'Ghost button edge'],
  ['glass-bg', 'Glass fill (pill)'],
  ['glass-line', 'Glass edge'],
  ['ink-nav', 'Header links'],
  ['ink-sub', 'Hero sub-line'],
  ['success', 'Done, healthy'],
  ['warning', 'Needs a look'],
  ['danger', 'Errors'],
  ['term-bg', 'Terminal (always dark)'],
] as const

const TYPE = [
  ['text-display', 'Display', 'One engine, three doors'],
  ['text-display-sm', 'Display S', 'Where is your site?'],
  ['text-2xl', '2XL', 'Shows the plan first'],
  ['text-lg', 'LG', 'Nothing else on the domain changes.'],
  ['text-base', 'Base', 'Every change is listed before anything happens.'],
  ['text-sm', 'SM', 'Helper text sits under the control.'],
  ['text-sm font-mono', 'Mono', 'npx namewire connect'],
] as const

const RADII = ['xs', 'sm', 'md', 'lg', 'xl'] as const
const SHADOWS = ['xs', 'sm', 'md', 'lg'] as const
const SPACING = [1, 2, 3, 4, 6, 8, 12, 16, 24] as const
const DURATIONS = [
  ['--duration-fast', '160ms', 'Hovers, toggles'],
  ['--duration-base', '240ms', 'State changes'],
  ['--duration-slow', '480ms', 'Reveals, rails'],
] as const
const EASINGS = [
  ['--ease-out', 'ease-(--ease-out)', 'Everything: fast start, soft landing'],
  ['--e-reveal', 'ease-[cubic-bezier(.18,.85,.26,1)]', 'Hero headline mask reveal'],
  ['--e-nav', 'ease-[cubic-bezier(.33,1,.68,1)]', 'Hero header entrance'],
] as const

const LOTTIES = [
  ['detect', detect],
  ['discover', discover],
  ['plan', plan],
  ['plug', plug],
  ['verify', verify],
  ['live', live],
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
      <h2 id={`${id}-t`} className="text-2xl font-medium">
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
  ['illustration', 'Lottie and character'],
  ['components', 'Components'],
] as const

export default function DesignPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-[calc(var(--bar-space)+4rem)] pb-24">
      <header className="max-w-3xl">
        <p className="text-sm text-fg-subtle">Design system</p>
        <h1 className="mt-3 text-display font-medium">White ink on a night sky</h1>
        <p className="mt-5 text-lg text-fg-muted">
          Every color is a token in one file. Orbit is the default: a black page, three tiers of white ink,
          glass and hairlines, with mint and violet from the hero painting as the only color. Dark is the
          default mode and paper is the light one; every component below reads only semantic tokens, so it
          works in all six combinations.
        </p>
        <div className="mt-6 flex items-center gap-2">
          <AccentPicker />
          <ModeToggle />
          <span className="text-sm text-fg-subtle">Same controls as the footer</span>
        </div>
        <nav aria-label="On this page" className="mt-10">
          <ul className="flex flex-wrap gap-2">
            {NAV.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="inline-flex h-8 items-center rounded-md border border-border px-3 text-sm text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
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
          lede="Each card is a nested scope with its own data-theme and data-mode. Same markup, six looks."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {THEMES.flatMap((t) =>
              (['light', 'dark'] as const).map((mode) => (
                <div
                  key={`${t.id}-${mode}`}
                  data-theme={t.id}
                  data-mode={mode}
                  className="grid gap-4 rounded-lg border border-border bg-bg p-4 text-fg"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{t.label}</span>
                    <span className="font-mono text-xs text-fg-subtle">{mode}</span>
                  </div>
                  <div className="flex gap-1.5">
                    {['bg-accent', 'bg-accent-2', 'bg-surface-2', 'bg-solid', 'bg-fg-subtle'].map((c) => (
                      <span key={c} className={cn('size-6 rounded-full ring-1 ring-border', c)} />
                    ))}
                  </div>
                  <div className="rounded-md border border-border bg-surface p-3">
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
            code={`[data-theme='tide'] {\n  --accent-h: 230;    /* hue, 0–360 */\n  --accent-c: 0.12;   /* chroma */\n  --accent-2-h: 190;\n  --accent-2-c: 0.14;\n}`}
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
          lede="Inter v4 with its optical-size axis for everything people read, Geist Mono for anything a machine reads. Weights 400 to 550; size and ink carry the hierarchy."
        >
          <div className="grid gap-6">
            {TYPE.map(([cls, label, sample]) => (
              <div
                key={label}
                className="grid items-baseline gap-2 border-b border-border pb-6 md:grid-cols-[8rem_minmax(0,1fr)]"
              >
                <span className="font-mono text-xs text-fg-subtle">{label}</span>
                <span className={cn(cls, cls.startsWith('text-display') && 'font-medium')}>{sample}</span>
              </div>
            ))}
            <div className="grid items-baseline gap-2 md:grid-cols-[8rem_minmax(0,1fr)]">
              <span className="font-mono text-xs text-fg-subtle">Hero (55u)</span>
              <span className="text-[55px] leading-[56px] font-[545] tracking-[-0.76px] [font-variation-settings:'opsz'_32]">
                Point any domain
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
                    className="block size-20 rounded-lg border border-border bg-surface"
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
                      className="block size-2 rounded-full bg-accent transition-transform ease-(--ease-out) motion-safe:group-hover:translate-x-[calc(min(20rem,60vw))]"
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
          id="illustration"
          title="Lottie and mascot"
          lede="Small shape-layer Lottie files with trim paths, drawn in theme ink through classes, so one file works in every theme and mode. They play once when scrolled into view, and show their last frame under reduced motion."
        >
          <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_18rem] md:items-center">
            <ul className="grid grid-cols-3 gap-4 sm:grid-cols-6">
              {LOTTIES.map(([name, data]) => (
                <li
                  key={name}
                  className="grid justify-items-center gap-3 rounded-lg border border-border bg-surface p-4"
                >
                  <Lottie data={data} className="size-12" />
                  <code className="font-mono text-xs text-fg-subtle">{name}</code>
                </li>
              ))}
            </ul>
            <figure className="grid gap-3">
              <Mascot scene />
              <figcaption className="text-sm text-fg-subtle">
                The satellite plugs its wire into the planet, then the port lights up. Poke it, then poke it
                again.
              </figcaption>
            </figure>
          </div>
          <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
            {POSES.map((pose) => (
              <li
                key={pose}
                className="grid justify-items-center gap-3 rounded-lg border border-border bg-surface px-3 pt-10 pb-4"
              >
                <Mascot pose={pose} className="w-full max-w-36" />
                <code className="font-mono text-xs text-fg-subtle">{pose}</code>
              </li>
            ))}
          </ul>
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4" aria-label="Moods">
            {MOODS.map((mood) => (
              <li
                key={mood}
                className="grid justify-items-center gap-3 rounded-lg border border-border bg-surface px-3 pt-10 pb-4"
              >
                <Mascot mood={mood} className="w-full max-w-36" />
                <code className="font-mono text-xs text-fg-subtle">{mood}</code>
              </li>
            ))}
          </ul>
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
          </div>
        </Block>
      </div>
    </div>
  )
}
