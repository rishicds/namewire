import { BRAND_LOGOS } from '@/features/site/brand-logos'
import { PROVIDERS } from './data'

/** Count what works, not what has a logo: some live providers (Namify) have no mark yet. */
const dns = PROVIDERS.filter((p) => p.release === 'live').length
const hosts = BRAND_LOGOS.filter((l) => l.kind === 'host').length

/** Right under the hero: everything that works today, as real marks. The roadmap lives in the coverage table. */
export function WorksWith() {
  return (
    <section aria-labelledby="works-with" className="border-y border-border">
      <div className="mx-auto max-w-6xl px-5 py-14 max-sm:py-10 sm:py-16">
        <div className="flex flex-col items-center gap-2 text-center">
          <h2 id="works-with" className="text-base font-medium text-fg">
            Works today with
          </h2>
          <p className="text-sm text-fg-subtle">
            {dns} DNS providers · {hosts} hosting platforms · your own server
          </p>
        </div>
        <ul className="mt-10 grid grid-cols-3 gap-3 max-sm:mt-6 max-sm:gap-2 md:grid-cols-4 lg:grid-cols-7">
          {BRAND_LOGOS.map((logo) => (
            <li
              key={logo.name}
              className="group flex h-16 items-center justify-center gap-2.5 rounded-xl border border-border bg-surface/40 px-3 text-fg-muted transition-colors duration-200 hover:border-border-strong hover:text-fg max-sm:h-[4.5rem] max-sm:flex-col max-sm:gap-1.5 max-sm:px-1"
            >
              <svg viewBox={logo.viewBox} aria-hidden="true" className="size-5 shrink-0 fill-current">
                <path d={logo.path} />
              </svg>
              <span className="truncate text-sm font-medium max-sm:max-w-full max-sm:text-xs">
                {logo.name}
              </span>
            </li>
          ))}
        </ul>
        <p className="mx-auto mt-8 max-w-xl text-center text-sm text-fg-subtle max-sm:mt-6">
          Site builders like Lovable, Bolt and Framer work too, through paste-records mode. More are coming
          soon.{' '}
          <a href="#coverage" className="text-fg-muted underline underline-offset-4 hover:text-fg">
            See the roadmap
          </a>
        </p>
      </div>
    </section>
  )
}
