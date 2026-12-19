import { STEPS } from './data'
import { Em, Section } from './section'

/** Five steps on a rail that fills as you scroll (CSS scroll-driven, decorative only). */
export function HowItWorks() {
  return (
    <Section
      id="how"
      eyebrow="How it works"
      title={
        <>
          Every command runs the same <Em>five</Em> steps
        </>
      }
      lede="New project or a site that has been live for years, it all goes through one code path. Nothing changes until you confirm."
    >
      <ol className="relative grid gap-4">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            className="step-row grid gap-4 md:grid-cols-[4rem_minmax(0,1fr)_minmax(0,1.1fr)] md:gap-8"
          >
            <div className="relative hidden md:flex md:justify-center">
              <span className="step-dot relative z-10 flex size-10 items-center justify-center rounded-full border border-border-strong bg-surface font-mono text-sm">
                {String(i + 1).padStart(2, '0')}
              </span>
              {i < STEPS.length - 1 ? (
                <span aria-hidden className="absolute top-10 -bottom-4 w-px bg-border">
                  <span className="step-fill block h-full w-full origin-top bg-[linear-gradient(var(--accent),var(--accent-2))]" />
                </span>
              ) : null}
            </div>
            <div className="reveal pb-2 md:pt-1.5">
              <h3 className="text-2xl font-semibold tracking-tight">
                <span className="mr-2 font-mono text-sm text-accent md:hidden">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {step.title}
              </h3>
              <p className="mt-2 text-fg-muted">{step.body}</p>
            </div>
            <div className="reveal mb-8 self-start overflow-x-auto rounded-lg border border-white/10 bg-term-bg px-4 py-3 font-mono text-xs leading-6 whitespace-nowrap text-term-fg [color-scheme:dark] sm:text-[0.8rem]">
              <span
                className={
                  step.line.startsWith('+')
                    ? 'text-term-add'
                    : step.line.startsWith('✓')
                      ? 'text-term-fg'
                      : 'text-term-dim'
                }
              >
                {step.line}
              </span>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}
