import { Lottie } from '@/design-system'
import { Satellite } from '@/features/site/satellite'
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
      lede="New project or a site that has been live for years, it all goes through one code path. Nothing changes until you confirm."
      aside={<Satellite className="hidden w-64 md:block lg:w-72" />}
    >
      <ol className="grid border-t border-border">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            className="grid gap-4 border-b border-border py-8 md:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.1fr)] md:items-center md:gap-8"
          >
            <Lottie data={ANIMATIONS[step.title]} className="size-12" />
            <div>
              <h3 className="flex items-baseline gap-3 text-xl font-medium">
                <span className="font-mono text-sm text-fg-subtle tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {step.title}
              </h3>
              <p className="mt-2 text-fg-muted">{step.body}</p>
            </div>
            <div className="overflow-x-auto rounded-md border border-white/10 bg-term-bg px-4 py-3 font-mono text-xs leading-6 whitespace-nowrap text-term-fg [color-scheme:dark] sm:text-[0.8125rem]">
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
