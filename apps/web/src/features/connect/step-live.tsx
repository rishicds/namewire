'use client'

import { Check, ExternalLink, LoaderCircle, Mail } from 'lucide-react'
import { motion } from 'motion/react'
import { buttonStyles, cn, Lottie } from '@/design-system'
import { Mascot } from '@/features/site/mascot'
import liveDrawing from './live.lottie.json'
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

const LIVE_SAY = { text: 'It’s live!' }

export function StepLive({ state, onRestart }: { state: WizardState; onRestart: () => void }) {
  const current = PHASES.findIndex((p) => p.id === state.phase)
  const live = state.phase === 'live'
  const announce = live ? `${state.domain} is live.` : PHASES[current]?.doing

  return (
    <div className="grid max-w-2xl gap-8">
      <p className="sr-only" aria-live="polite" role="status">
        {announce}
      </p>

      <div className="grid items-center gap-8 sm:grid-cols-[minmax(0,1fr)_14rem]">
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
                      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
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
                    <Check aria-hidden className="size-5" strokeWidth={2.5} />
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
        {/* The satellite reaches for the planet while we check, then celebrates once the site is live. */}
        <Mascot
          scene
          connected={live}
          pose={live ? 'celebrate' : 'idle'}
          mood={live ? 'excited' : 'focused'}
          say={live ? LIVE_SAY : undefined}
          className="max-sm:hidden"
        />
      </div>

      {live ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="grid justify-items-center rounded-xl border border-accent-line bg-surface p-8 text-center"
        >
          <Lottie data={liveDrawing} className="size-16" />
          <p className="mt-4 text-sm text-accent">Live</p>
          <p className="mt-1 text-3xl font-medium break-all sm:text-4xl">{state.domain}</p>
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
              className={buttonStyles({ variant: 'outline', size: 'lg' })}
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
