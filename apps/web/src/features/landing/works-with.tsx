import { BRAND_LOGOS } from './brand-logos'

/** What works today, as real marks. Everything still on the roadmap lives in the coverage table, not here. */
export function WorksWith() {
  return (
    <section aria-labelledby="works-with" className="border-y border-border py-12">
      <div className="mx-auto max-w-6xl px-5 text-center">
        <h2 id="works-with" className="text-sm text-fg-subtle">
          Works today with
        </h2>
        <ul className="mx-auto mt-8 flex max-w-4xl flex-wrap items-center justify-center gap-x-12 gap-y-6">
          {BRAND_LOGOS.map((logo) => (
            <li
              key={logo.name}
              className="flex items-center gap-2.5 text-fg-muted transition-colors duration-200 hover:text-fg"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 fill-current">
                <path d={logo.path} />
              </svg>
              <span className="text-lg font-medium whitespace-nowrap">{logo.name}</span>
            </li>
          ))}
        </ul>
        <p className="mx-auto mt-8 max-w-xl text-sm text-fg-subtle">
          Plus your own server, and site builders like Lovable, Bolt and Framer through paste-records mode.{' '}
          <a href="#coverage" className="text-fg-muted underline underline-offset-4 hover:text-fg">
            See what&rsquo;s coming next
          </a>
        </p>
      </div>
    </section>
  )
}
