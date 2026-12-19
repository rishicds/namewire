import { cn } from '@/design-system'
import { PROVIDERS, type Release, TARGETS } from './data'
import { Section } from './section'

/** Release as quiet mono text: mint for what ships in v1, muted for later, amber for the fallback. */
const TONE: Record<Release, string> = {
  v1: 'text-accent',
  'v1.1': 'text-fg-subtle',
  'v1.2': 'text-fg-subtle',
  fallback: 'text-warning',
}
const ReleaseTag = ({ release }: { release: Release }) => (
  <span className={cn('font-mono text-xs whitespace-nowrap', TONE[release])}>{release}</span>
)

export function Coverage() {
  return (
    <Section
      id="coverage"
      eyebrow="Coverage"
      title="Where your domain lives, and where your site runs"
      lede="Two kinds of plugin: providers (registrar and DNS) and targets (deploy platforms). Each implements a small interface, so the community can add more."
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <h3 className="mb-4 flex items-center justify-between font-medium">
            Providers
            <span className="flex gap-3">
              <ReleaseTag release="v1" />
              <ReleaseTag release="v1.1" />
              <ReleaseTag release="v1.2" />
            </span>
          </h3>
          <ul className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
            {PROVIDERS.map((p) => (
              <li key={p.name} className="flex items-start justify-between gap-3 bg-bg p-4">
                <span>
                  <span className="block font-medium">{p.name}</span>
                  <span className="block text-sm text-fg-subtle">{p.note}</span>
                </span>
                <ReleaseTag release={p.release} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-4 font-medium">Deploy targets</h3>
          <div className="grid gap-4">
            {TARGETS.map((t) => (
              <div key={t.tier} className="rounded-lg border border-border bg-surface p-5">
                <p className="font-medium">{t.tier}</p>
                <p className="mt-1 text-sm text-fg-muted">{t.how}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {t.names.map((n) => (
                    <li
                      key={n.name}
                      className="inline-flex h-8 items-center gap-2 rounded-md border border-border px-3 text-sm"
                    >
                      {n.name} <ReleaseTag release={n.release} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  )
}
