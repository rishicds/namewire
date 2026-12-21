import { Badge, Lottie } from '@/design-system'
import { Mascot } from '@/features/site/mascot'
import { STEPS } from './data'
import detect from './lottie/detect.lottie.json'
import discover from './lottie/discover.lottie.json'
import plan from './lottie/plan.lottie.json'
import plug from './lottie/plug.lottie.json'
import verify from './lottie/verify.lottie.json'
import { Section } from './section'

const ANIMATIONS: Record<(typeof STEPS)[number]['title'], object> = {
  Detect: detect,
  Discover: discover,
  Plan: plan,
  Apply: plug,
  Verify: verify,
}

/** Five steps, each with a small drawing of what it does, and the line the CLI prints for it. */
export function HowItWorks() {
  return (
    <Section
      id="how"
      eyebrow="How it works"
      title="Every command runs the same five steps"
      lede="New project or a site that has been live for years, it all goes through one code path. Nothing changes until you approve it."
      aside={<Mascot scene className="hidden w-64 md:block lg:w-72" />}
      className="pb-0 sm:pb-0"
    >
      <ol className="grid border-t border-border max-md:border-t-0">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-4 border-b border-border py-6 max-md:relative max-md:gap-y-3 max-md:border-b-0 max-md:pt-0 max-md:pb-8 max-md:last:pb-0 md:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.1fr)] md:items-center md:gap-8 md:py-8"
          >
            {/* Phones: a thin rail joins each step to the next, so the list reads as a timeline. */}
            {i < STEPS.length - 1 ? (
              <span aria-hidden className="absolute top-12 bottom-1 left-5 w-px bg-border md:hidden" />
            ) : null}
            <Lottie data={ANIMATIONS[step.title]} className="size-10 md:size-12" />
            <div>
              <h3 className="flex items-baseline gap-3 text-xl font-medium">
                <span className="font-mono text-sm text-fg-subtle tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {step.title}
                {/* The approval gate: the one step that waits for you. */}
                {step.title === 'Apply' ? (
                  <Badge tone="accent" className="self-center">
                    Needs your yes
                  </Badge>
                ) : null}
              </h3>
              <p className="mt-2 text-fg-muted">{step.body}</p>
            </div>
            <div className="col-start-2 overflow-x-auto rounded-md max-md:whitespace-normal md:col-span-1 border border-white/10 bg-term-bg px-4 py-3 font-mono text-xs leading-6 whitespace-nowrap text-term-fg [color-scheme:dark] sm:text-[0.8125rem]">
              <span className={step.line.startsWith('+') ? 'text-term-add' : 'text-term-dim'}>
                {step.line}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}
