'use client'

import { ArrowLeft, ArrowRight, FlaskConical } from 'lucide-react'
import { MotionConfig, motion } from 'motion/react'
import { useEffect, useReducer, useRef, useState } from 'react'
import { Button, Steps } from '@/design-system'
import { applyPlan, IS_PREVIEW } from '@/lib/connect-service'
import { canContinue, initialState, type PlanResult, reducer, STEPS, type WizardState } from './machine'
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

  function connect({ plan }: PlanResult) {
    if (!plan) return
    abort.current = new AbortController()
    dispatch({ type: 'phase', phase: 'checking' })
    applyPlan(plan, (phase) => dispatch({ type: 'phase', phase }), abort.current.signal)
  }

  const showNav = step.id !== 'plan' && step.id !== 'live'

  return (
    <MotionConfig reducedMotion="user">
      {IS_PREVIEW ? <ComingSoon /> : null}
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
              <div className="mt-10 flex items-center gap-3 border-t border-border pt-6">
                {state.step > 0 ? (
                  <Button variant="ghost" onClick={() => dispatch({ type: 'back' })}>
                    <ArrowLeft aria-hidden /> Back
                  </Button>
                ) : null}
                {showNav ? (
                  <Button
                    className="ml-auto"
                    disabled={!canContinue(state)}
                    onClick={() => dispatch({ type: 'next' })}
                  >
                    Continue <ArrowRight aria-hidden />
                  </Button>
                ) : null}
              </div>
            ) : null}
          </motion.div>
        </section>
      </div>
    </MotionConfig>
  )
}

/** Until 0.2 the wizard only simulates: say so first, and point at what works today. */
function ComingSoon() {
  return (
    <div
      role="note"
      className="mb-10 flex gap-3 rounded-lg border border-warning/40 bg-warning/5 p-4 text-sm max-sm:flex-col sm:items-center"
    >
      <FlaskConical aria-hidden className="size-5 shrink-0 text-warning" />
      <p className="text-fg-muted">
        <span className="font-medium text-fg">The web app is coming soon.</span> This is a preview you can
        click through: it doesn’t connect accounts or change anything. To connect a domain today, run{' '}
        <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-fg">
          npx namewire connect
        </code>
        .
      </p>
      <a
        href="/docs#quickstart"
        className="shrink-0 text-fg underline underline-offset-4 hover:text-accent sm:ml-auto"
      >
        Get started
      </a>
    </div>
  )
}
