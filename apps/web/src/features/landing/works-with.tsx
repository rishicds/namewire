import { MARQUEE } from './data'

/** The names namewire works with, as one calm line of text. */
export function WorksWith() {
  return (
    <section aria-labelledby="works-with" className="border-y border-border py-12">
      <div className="mx-auto max-w-6xl px-5 text-center">
        <h2 id="works-with" className="text-sm text-fg-subtle">
          Registrars, DNS hosts and platforms, one flow
        </h2>
        <ul className="mx-auto mt-6 flex max-w-4xl flex-wrap justify-center gap-x-8 gap-y-3">
          {MARQUEE.map((name) => (
            <li key={name} className="text-lg font-medium whitespace-nowrap text-fg-muted">
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
