'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import { MotionConfig, motion } from 'motion/react'
import Link from 'next/link'
import { useEffect, useReducer, useRef, useState } from 'react'
import { Button, Steps } from '@/design-system'
import { applyPlan, waitUntilLive } from '@/lib/connect-service'
import { companyById } from './catalog'
import { initialState, nextNeed, type PlanResult, reducer, STEPS, type WizardState } from './machine'
import { StepAccount } from './step-account'
import { StepDomain } from './step-domain'
import { StepLive } from './step-live'
import { StepPlan } from './step-plan'
import { StepSite } from './step-site'

const TITLES: Record<(typeof STEPS)[number]['id'], { title: string; sub: (s: WizardState) => string }> = {
  site: { title: 'Where is your site?', sub: () => 'Pick where you built or host it.' },
  domain: { title: 'Do you have a domain?', sub: () => 'Your address on the web, like rishipaul.com.' },
  account: {
    title: 'Connect where your domain lives',
    sub: (s) => `So we can point ${s.domain} at your site for you.`,
  },
  plan: {
    title: 'Here’s what will happen',
    sub: () => 'Read it, then press Connect. Nothing changes before that.',
  },
  live: {
    title: 'Going live',
    sub: (s) => `Hang tight. This usually takes a minute or two for ${s.domain}.`,
  },
}

/** Remount on "Connect another" to start clean. */
export function ConnectWizard() {
  const [run, setRun] = useState(0)
  return <Wizard key={run} onRestart={() => setRun((n) => n + 1)} />
}

function Wizard({ onRestart }: { onRestart: () => void }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const step = STEPS[state.step] ?? STEPS[0]
  const copy = TITLES[step.id]
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  const abort = useRef<AbortController>(null)

  // Move focus to the new step's heading so keyboard and screen-reader users land in the right place.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the step change is the trigger
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    heading.current?.focus()
  }, [state.step])

  useEffect(() => () => abort.current?.abort(), [])

  async function connect({ plan }: PlanResult) {
    if (!plan) return
    abort.current = new AbortController()
    const { signal } = abort.current
    const onPhase = (phase: 'checking' | 'securing' | 'live') => dispatch({ type: 'phase', phase })
    const manual = (companyById(state.companyId)?.method ?? 'manual') === 'manual'
    try {
      if (manual) return await waitUntilLive(plan, onPhase, signal, true)
      const { followUp } = await applyPlan(plan, onPhase, signal)
      if (followUp) dispatch({ type: 'followUp', plan: followUp })
    } catch (e) {
      if (!signal.aborted)
        dispatch({ type: 'failed', message: e instanceof Error ? e.message : 'That didn’t work. Try again.' })
    }
  }

  const showNav = step.id !== 'plan' && step.id !== 'live'
  const need = showNav ? nextNeed(state) : undefined

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav aria-label="Progress">
            <Steps
              items={STEPS}
              current={state.phase === 'live' ? STEPS.length : state.step}
              onSelect={state.phase === 'idle' ? (i) => dispatch({ type: 'goto', step: i }) : undefined}
              className="max-lg:hidden"
            />
            <Steps items={STEPS} current={state.step} orientation="horizontal" className="lg:hidden" />
          </nav>
          <Link
            href="/connections"
            className="mt-8 inline-block text-sm text-fg-subtle underline-offset-4 hover:text-fg hover:underline max-lg:hidden"
          >
            Your linked accounts
          </Link>
        </aside>

        <section aria-labelledby="step-title" className="min-w-0">
          <motion.div
            key={step.id}
            // No entrance on first paint (SSR stays visible); every later step slides in.
            initial={state.step === 0 && !state.platformId ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="mb-8">
              <p className="font-mono text-xs text-fg-subtle">
                Step {state.step + 1} of {STEPS.length}
              </p>
              <h2
                id="step-title"
                ref={heading}
                tabIndex={-1}
                className="mt-2 text-display-sm font-medium outline-none"
              >
                {copy.title}
              </h2>
              <p className="mt-2 text-fg-muted">{copy.sub(state)}</p>
            </header>

            {step.id === 'site' ? <StepSite state={state} dispatch={dispatch} /> : null}
            {step.id === 'domain' ? <StepDomain state={state} dispatch={dispatch} /> : null}
            {step.id === 'account' ? <StepAccount state={state} dispatch={dispatch} /> : null}
            {step.id === 'plan' ? <StepPlan state={state} onConnect={connect} /> : null}
            {step.id === 'live' ? <StepLive state={state} onRestart={onRestart} /> : null}

            {showNav || step.id === 'plan' ? (
              // Sticky, so Continue (and why it's not ready yet) stays in view while a step grows.
              <div className="sticky bottom-0 z-10 mt-10 flex items-center gap-3 border-t border-border bg-bg/85 py-4 backdrop-blur-md">
                {state.step > 0 ? (
                  <Button variant="ghost" onClick={() => dispatch({ type: 'back' })}>
                    <ArrowLeft aria-hidden /> Back
                  </Button>
                ) : null}
                {showNav ? (
                  <>
                    <p aria-live="polite" className="ml-auto text-right text-sm text-fg-subtle max-sm:hidden">
                      {need}
                    </p>
                    <Button
                      className="max-sm:ml-auto"
                      disabled={need !== undefined}
                      onClick={() => dispatch({ type: 'next' })}
                    >
                      Continue <ArrowRight aria-hidden />
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </motion.div>
        </section>
      </div>
    </MotionConfig>
  )
}
