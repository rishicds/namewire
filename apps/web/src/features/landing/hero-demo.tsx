'use client'

import { Check, Lock, Pause, Play } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { type ReactNode, useEffect, useState } from 'react'
import { cn, Terminal } from '@/design-system'

/**
 * The hero's story told twice, in lockstep: the CLI a developer runs, and the same
 * engine as the web flow Priya sees. One frame counter drives both.
 */

type Line = { at: number; node: ReactNode }

const D = 'text-term-dim'
const LINES: Line[] = [
  {
    at: 1,
    node: (
      <span className={D}>
        ◇ Detected Vercel project <span className="text-term-fg">my-app</span> (vercel.json)
      </span>
    ),
  },
  {
    at: 2,
    node: (
      <span className={D}>
        ◇ Domain <span className="text-term-fg">app.rishipaul.com</span>{' '}
        <span className="opacity-60">(base rishipaul.com)</span>
      </span>
    ),
  },
  { at: 3, node: <span className="text-term-fg">Plan · Cloudflare + Vercel</span> },
  { at: 3, node: <span className="text-term-warn">~ attach app.rishipaul.com on Vercel</span> },
  { at: 4, node: <span className="text-term-add">+ CNAME app.rishipaul.com → 76a1.vercel-dns-017.com</span> },
  { at: 4, node: <span className={D}> create 1 · update 0 · delete 0</span> },
  {
    at: 5,
    node: (
      <span>
        <span className="text-term-accent">?</span> Apply this plan?{' '}
        <span className="text-term-accent">› yes</span>
      </span>
    ),
  },
  {
    at: 6,
    node: (
      <span>
        <Tick /> Checking <span className={D}>ns1.cloudflare.com answers</span>
      </span>
    ),
  },
  {
    at: 7,
    node: (
      <span>
        <Tick /> Securing <span className={D}>certificate issued</span>
      </span>
    ),
  },
  {
    at: 8,
    node: (
      <span>
        <span className="text-term-accent">●</span> Live{' '}
        <span className="text-term-fg underline decoration-term-accent/50 underline-offset-4">
          https://app.rishipaul.com
        </span>{' '}
        <span className={D}>38s</span>
      </span>
    ),
  },
]
const LAST = 8
const DELAYS = [1500, 900, 900, 1000, 1100, 1300, 1300, 1200, 4200] // time spent on each frame

function Tick() {
  return <span className="text-term-add">✓</span>
}

export function HeroDemo() {
  // The server can't know the preference; render the animated version first, then switch after
  // hydration so both renders match.
  const prefersReduced = useReducedMotion()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const reduce = mounted && prefersReduced
  const [frame, setFrame] = useState(0)
  const [paused, setPaused] = useState(false)
  // Below lg the panels take turns behind a toggle instead of stacking; both share one frame counter.
  const [view, setView] = useState<'terminal' | 'browser'>('terminal')
  const shown = reduce ? LAST : frame

  useEffect(() => {
    if (reduce || paused) return
    const t = setTimeout(() => setFrame((f) => (f >= LAST ? 0 : f + 1)), DELAYS[frame])
    return () => clearTimeout(t)
  }, [frame, paused, reduce])

  return (
    <div className="relative grid gap-4 lg:grid-cols-[1.25fr_1fr]">
      <fieldset className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-bg-subtle p-1 sm:w-80 lg:hidden">
        <legend className="sr-only">Show the demo</legend>
        {(['terminal', 'browser'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={cn(
              'h-11 rounded-md border text-sm font-medium transition-colors',
              view === v
                ? 'border-border bg-surface-2 text-fg'
                : 'border-transparent text-fg-subtle hover:text-fg-muted',
            )}
          >
            {v === 'terminal' ? 'In your terminal' : 'In your browser · soon'}
          </button>
        ))}
      </fieldset>
      <figure className={cn('min-w-0', view !== 'terminal' && 'max-lg:hidden')}>
        <figcaption className="mb-2 font-mono text-xs text-fg-subtle max-lg:sr-only">
          In your terminal
        </figcaption>
        <Terminal
          title="~/code/my-app"
          actions={
            reduce ? null : (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="relative inline-flex size-6 items-center justify-center rounded-sm text-term-dim after:absolute after:-inset-2.5 hover:bg-white/10 hover:text-term-fg"
              >
                <span className="sr-only">{paused ? 'Play demo' : 'Pause demo'}</span>
                {paused ? <Play aria-hidden className="size-3" /> : <Pause aria-hidden className="size-3" />}
              </button>
            )
          }
        >
          <div
            className="min-h-[19rem] max-sm:text-[0.75rem] sm:min-h-[17rem]"
            aria-label="namewire connect, running in a terminal"
            role="img"
          >
            <p>
              <span className="text-term-accent">$</span>{' '}
              <span
                key={shown === 0 ? 'typing' : 'typed'}
                className={cn(
                  'inline-block overflow-hidden align-bottom whitespace-nowrap',
                  shown === 0 && !reduce && 'w-[21ch] motion-safe:animate-[typing_1s_steps(21)_both]',
                )}
              >
                npx namewire connect
              </span>
              {shown === 0 ? <span className="caret ml-0.5 text-term-accent" /> : null}
            </p>
            {LINES.map((l, i) => ({ ...l, i }))
              .filter((l) => l.at <= shown)
              .map((l) => (
                <motion.p
                  key={l.i}
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25 }}
                  className="-indent-[2ch] whitespace-pre-wrap pl-[2ch]"
                >
                  {l.node}
                </motion.p>
              ))}
          </div>
        </Terminal>
      </figure>

      <figure className={cn('min-w-0', view !== 'browser' && 'max-lg:hidden')}>
        <figcaption className="mb-2 font-mono text-xs text-fg-subtle max-lg:sr-only">
          In your browser
        </figcaption>
        <WebPanel frame={shown} />
      </figure>
    </div>
  )
}

function WebPanel({ frame }: { frame: number }) {
  const phase = frame >= 8 ? 'live' : frame >= 7 ? 'securing' : frame >= 6 ? 'checking' : null
  return (
    <div
      role="img"
      aria-label="The same connection in the namewire web app: point rishipaul.com at your Lovable site"
      className="overflow-hidden rounded-lg border border-border bg-surface"
    >
      <div className="flex h-10 items-center gap-3 border-b border-border bg-bg-subtle px-4">
        <span className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-border-strong" />
          <span className="size-2.5 rounded-full bg-border-strong" />
          <span className="size-2.5 rounded-full bg-border-strong" />
        </span>
        <span className="flex h-6 flex-1 items-center justify-center gap-1.5 rounded-sm bg-surface-2 font-mono text-xs text-fg-subtle">
          <Lock aria-hidden className="size-3" /> namewire.rishipaul.com/connect
        </span>
      </div>
      {/* Three stacked layers in one grid cell: CSS cross-fades between them, height never changes. */}
      <div className="grid min-h-[21.5rem] items-center p-6 sm:min-h-[19.5rem]">
        <Layer active={frame < 3} className="grid gap-3">
          <span className="font-mono text-xs text-fg-subtle">Step 1 of 5</span>
          <span className="text-lg font-semibold">Where is your site?</span>
          <div className="grid grid-cols-3 gap-2">
            {['Vercel', 'Lovable', 'Bolt'].map((n) => (
              <span
                key={n}
                className={cn(
                  'rounded-md border px-2 py-2.5 text-center text-xs transition-colors duration-300',
                  n === 'Lovable' && frame >= 1
                    ? 'border-accent bg-surface-2 text-fg'
                    : 'border-border text-fg-muted',
                )}
              >
                {n}
              </span>
            ))}
          </div>
          <span
            className={cn(
              'text-xs text-fg-subtle transition-opacity',
              frame >= 2 ? 'opacity-100' : 'opacity-0',
            )}
          >
            ✓ 2 settings pasted from Lovable
          </span>
        </Layer>
        <Layer active={frame >= 3 && phase === null} className="grid gap-4">
          <span className="font-mono text-xs text-fg-subtle">Step 4 of 5</span>
          <p className="text-2xl leading-tight font-medium sm:text-[1.7rem]">
            Point rishipaul.com at your Lovable site
          </p>
          <p className="text-sm text-fg-muted">Nothing else on the domain changes.</p>
          <span
            className={cn(
              'inline-flex h-10 w-fit items-center rounded-md bg-solid px-5 text-sm font-medium text-ink-dark transition-transform duration-150',
              frame === 5 && 'scale-[0.97]',
            )}
          >
            Connect
          </span>
        </Layer>
        <Layer active={phase !== null} className="grid gap-4">
          {(['checking', 'securing', 'live'] as const).map((p, i) => {
            const idx = phase ? ['checking', 'securing', 'live'].indexOf(phase) : -1
            const done = i < idx || phase === 'live'
            const doing = i === idx && phase !== 'live'
            return (
              <div key={p} className="flex items-center gap-3">
                <span
                  className={cn(
                    'flex size-7 items-center justify-center rounded-full border-2 transition-colors duration-300',
                    done
                      ? 'border-accent bg-accent text-accent-fg'
                      : doing
                        ? 'border-accent'
                        : 'border-border',
                  )}
                >
                  {done ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : null}
                  {doing ? <span className="size-2 rounded-full bg-accent" /> : null}
                </span>
                <span className={cn('text-sm', done || doing ? 'text-fg' : 'text-fg-subtle')}>
                  {p === 'checking' ? 'Checking' : p === 'securing' ? 'Securing (HTTPS)' : 'Live'}
                </span>
              </div>
            )
          })}
          {phase === 'live' ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-1 rounded-md border border-accent-line bg-accent-soft px-4 py-3"
            >
              <span className="font-mono text-sm">
                <span className="text-accent">●</span> rishipaul.com is live
              </span>
            </motion.div>
          ) : null}
        </Layer>
      </div>
    </div>
  )
}

function Layer({
  active,
  className,
  children,
}: {
  active: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div
      aria-hidden={!active}
      className={cn(
        'col-start-1 row-start-1 transition-[opacity,translate] duration-300 ease-(--ease-out)',
        active ? 'opacity-100' : 'pointer-events-none opacity-0 motion-safe:translate-y-2',
        className,
      )}
    >
      {children}
    </div>
  )
}
