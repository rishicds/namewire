import { Marquee } from '@/design-system'
import { MARQUEE } from './data'

export function LogoMarquee() {
  return (
    <section aria-label="Works with" className="border-y border-border bg-bg-subtle/60 py-8">
      <div className="mx-auto max-w-6xl px-5">
        <p className="mb-6 text-center font-mono text-xs tracking-[0.18em] text-fg-subtle uppercase">
          Registrars, DNS hosts and platforms, one flow
        </p>
        <Marquee label="list of supported providers" duration={50}>
          {MARQUEE.map((name) => (
            <span
              key={name}
              className="text-xl font-semibold tracking-tight whitespace-nowrap text-fg-subtle sm:text-2xl"
            >
              {name}
            </span>
          ))}
        </Marquee>
      </div>
    </section>
  )
}
