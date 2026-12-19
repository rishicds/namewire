import { cn } from '@/design-system'
import { BRAND_LOGOS } from '@/features/site/brand-logos'
import { REPO_URL } from '@/lib/site'
import { PROVIDERS, type Release, TARGETS } from './data'
import { Section } from './section'

const LABEL: Record<Release, string> = { live: 'Available', soon: 'Soon', guided: 'Guided' }
const TONE: Record<Release, string> = { live: 'text-accent', soon: 'text-fg-subtle', guided: 'text-warning' }
const ReleaseTag = ({ release }: { release: Release }) => (
  <span className={cn('font-mono text-xs whitespace-nowrap', TONE[release])}>{LABEL[release]}</span>
)

const LOGOS = new Map(BRAND_LOGOS.map((l) => [l.name, l]))

/** The brand mark, or a quiet initial for providers that don't have one here yet. */
function Mark({ name, logo }: { name: string; logo?: string }) {
  const mark = logo ? LOGOS.get(logo) : undefined
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-surface text-fg-muted">
      {mark ? (
        <svg viewBox={mark.viewBox} aria-hidden="true" className="size-[18px] fill-current">
          <path d={mark.path} />
        </svg>
      ) : (
        <span aria-hidden="true" className="text-sm font-medium">
          {name[0]}
        </span>
      )}
    </span>
  )
}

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
              <ReleaseTag release="live" />
              <ReleaseTag release="soon" />
            </span>
          </h3>
          <ul className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
            {PROVIDERS.map((p) => (
              <li
                key={p.name}
                className={cn('flex items-start gap-3 bg-bg p-4', p.release !== 'live' && 'text-fg-muted')}
              >
                <Mark name={p.name} logo={p.logo} />
                <span className="min-w-0 flex-1">
                  {/* The tag rides on the name line, so the note gets the tile's full width. */}
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{p.name}</span>
                    <ReleaseTag release={p.release} />
                  </span>
                  <span className="block text-sm text-fg-subtle">{p.note}</span>
                </span>
              </li>
            ))}
            {/* Fills the grid's last cell; doubles as the ask for the next provider. */}
            <li className="flex items-center gap-3 bg-bg p-4 sm:col-span-1">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-dashed border-border-strong text-fg-subtle">
                +
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">More coming soon</span>
                <a
                  href={`${REPO_URL}/issues/new?template=provider.yml`}
                  className="block text-sm text-fg-subtle underline underline-offset-4 hover:text-fg"
                >
                  Request or build a provider
                </a>
              </span>
            </li>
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
