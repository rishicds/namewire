'use client'

import { Check, ExternalLink, LoaderCircle, Mail } from 'lucide-react'
import { motion } from 'motion/react'
import { buttonStyles, cn } from '@/design-system'
import type { Phase, WizardState } from './machine'

const PHASES: { id: Exclude<Phase, 'idle'>; label: string; doing: string; done: string }[] = [
  {
    id: 'checking',
    label: 'Checking',
    doing: 'Making sure your domain points at your site…',
    done: 'Your domain points at your site.',
  },
  {
    id: 'securing',
    label: 'Securing',
    doing: 'Setting up the padlock (HTTPS)…',
    done: 'The padlock is on. Visitors get a secure connection.',
  },
  { id: 'live', label: 'Live', doing: 'Opening the doors…', done: 'Your site is live.' },
]

export function StepLive({ state, onRestart }: { state: WizardState; onRestart: () => void }) {
  const current = PHASES.findIndex((p) => p.id === state.phase)
  const live = state.phase === 'live'
  const announce = live ? `${state.domain} is live.` : PHASES[current]?.doing

  return (
    <div className="grid max-w-2xl gap-8">
      <p className="sr-only" aria-live="polite" role="status">
        {announce}
      </p>

      <ol className="grid gap-0">
        {PHASES.map((p, i) => {
          const status = i < current || live ? 'done' : i === current ? 'doing' : 'todo'
          return (
            <li key={p.id} className="relative flex gap-4 pb-8 last:pb-0">
              {i < PHASES.length - 1 ? (
                <span
                  aria-hidden
                  className="absolute top-10 bottom-1 left-[19px] w-0.5 overflow-hidden rounded-full bg-border"
                >
                  <motion.span
                    className="block h-full w-full origin-top bg-accent"
                    initial={false}
                    animate={{ scaleY: status === 'done' ? 1 : 0 }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  />
                </span>
              ) : null}
              <span
                className={cn(
                  'relative flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-(--duration-base)',
                  status === 'done' && 'border-accent bg-accent text-accent-fg',
                  status === 'doing' && 'border-accent text-accent',
                  status === 'todo' && 'border-border text-fg-subtle',
                )}
              >
                {status === 'done' ? (
                  <motion.span
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', bounce: 0.5, duration: 0.5 }}
                  >
                    <Check aria-hidden className="size-5" strokeWidth={3} />
                  </motion.span>
                ) : status === 'doing' ? (
                  <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" />
                ) : (
                  <span className="font-mono text-sm">{i + 1}</span>
                )}
              </span>
              <div className="pt-1.5">
                <p className={cn('font-medium', status === 'todo' && 'text-fg-subtle')}>{p.label}</p>
                <p className="text-sm text-fg-muted">
                  {status === 'done' ? p.done : status === 'doing' ? p.doing : '\u00a0'}
                </p>
              </div>
            </li>
          )
        })}
      </ol>

      {live ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="relative isolate overflow-hidden rounded-2xl border border-accent-line bg-accent-soft p-8 text-center"
        >
          {/* Propagation ripple: the domain's "signal" spreading out. */}
          <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 grid place-items-center">
            {[0, 0.6, 1.2].map((d) => (
              <span
                key={d}
                className="ripple-ring absolute size-40 rounded-full border border-accent"
                style={{ animationDelay: `${d}s` }}
              />
            ))}
          </span>
          <p className="font-mono text-sm text-accent">● live</p>
          <p className="mt-2 font-serif text-4xl tracking-tight italic sm:text-5xl">{state.domain}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href={`https://${state.domain}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles({ size: 'lg' })}
            >
              Open your site <ExternalLink aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            <button
              type="button"
              onClick={onRestart}
              className={buttonStyles({ variant: 'ghost', size: 'lg' })}
            >
              Connect another
            </button>
          </div>
          <p className="mt-6 inline-flex items-center gap-2 text-sm text-fg-muted">
            <Mail aria-hidden className="size-4" /> We’ll email you if anything ever needs your attention.
          </p>
        </motion.div>
      ) : null}
    </div>
  )
}
