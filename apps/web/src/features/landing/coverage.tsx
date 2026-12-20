import { ChevronDown } from 'lucide-react'
import { cn } from '@/design-system'
import { BRAND_LOGOS } from '@/features/site/brand-logos'
import { REPO_URL } from '@/lib/site'
import { PROVIDERS, type Release, TARGETS } from './data'
import { Section } from './section'

const LABEL: Record<Release, string> = { live: 'Available', soon: 'Soon', guided: 'Guided' }
const TONE: Record<Release, string> = { live: 'text-accent', soon: 'text-fg-subtle', guided: 'text-warning' }
const ReleaseTag = ({ release, className }: { release: Release; className?: string }) => (
  <span className={cn('font-mono text-xs whitespace-nowrap', TONE[release], className)}>
    {LABEL[release]}
  </span>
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

type Provider = (typeof PROVIDERS)[number]

function ProviderTile({ p, className }: { p: Provider; className?: string }) {
  return (
    <li
      className={cn('flex items-start gap-3 bg-bg p-4', p.release !== 'live' && 'text-fg-muted', className)}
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
  )
}

/** Below lg the roadmap folds away behind a disclosure; desktop shows every provider in one grid. */
const LATER = PROVIDERS.filter((p) => p.release !== 'live')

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
              <ProviderTile
                key={p.name}
                p={p}
                className={p.release !== 'live' ? 'max-lg:hidden' : undefined}
              />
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
          <details className="group mt-3 overflow-hidden rounded-lg border border-border lg:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 font-medium [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Show roadmap</span>
              <span className="hidden group-open:inline">Hide roadmap</span>
              <span className="font-mono text-xs text-fg-subtle">{LATER.length} more</span>
              <ChevronDown
                aria-hidden
                className="ml-auto size-4 text-fg-subtle transition-transform group-open:rotate-180"
              />
            </summary>
            <ul className="grid gap-px border-t border-border bg-border sm:grid-cols-2">
              {LATER.map((p) => (
                <ProviderTile key={p.name} p={p} />
              ))}
            </ul>
          </details>
        </div>
        <div>
          <h3 className="mb-4 font-medium">Deploy targets</h3>
          <div className="grid gap-4">
            {TARGETS.map((t) => (
              <div key={t.tier} className="rounded-lg border border-border bg-surface p-5 max-sm:p-4">
                <p className="font-medium">{t.tier}</p>
                <p className="mt-1 text-sm text-fg-muted">{t.how}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {t.names.map((n) => (
                    <li
                      key={n.name}
                      className="inline-flex h-8 items-center gap-2 rounded-md border border-border px-3 text-sm"
                    >
                      {n.name} {/* Phones: a chip without a tag is available; only "Soon" keeps its label. */}
                      <ReleaseTag
                        release={n.release}
                        className={n.release === 'live' ? 'max-lg:hidden' : undefined}
                      />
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
