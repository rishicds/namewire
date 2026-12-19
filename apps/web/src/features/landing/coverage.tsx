import { Badge, type BadgeTone } from '@/design-system'
import { PROVIDERS, type Release, TARGETS } from './data'
import { Em, Section } from './section'

const TONE: Record<Release, BadgeTone> = {
  v1: 'accent',
  'v1.1': 'neutral',
  'v1.2': 'neutral',
  fallback: 'warning',
}
const ReleaseBadge = ({ release }: { release: Release }) => (
  <Badge tone={TONE[release]} className={release === 'v1.2' ? 'opacity-70' : undefined}>
    {release}
  </Badge>
)

export function Coverage() {
  return (
    <Section
      id="coverage"
      eyebrow="Coverage"
      title={
        <>
          Where your domain lives, and where your site <Em>runs</Em>
        </>
      }
      lede="Two kinds of plugin: providers (registrar and DNS) and targets (deploy platforms). Each implements a small interface, so the community can add more."
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <h3 className="mb-4 flex items-center justify-between font-medium">
            Providers
            <span className="flex gap-1.5">
              <ReleaseBadge release="v1" />
              <ReleaseBadge release="v1.1" />
              <ReleaseBadge release="v1.2" />
            </span>
          </h3>
          <ul className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
            {PROVIDERS.map((p) => (
              <li
                key={p.name}
                className="flex items-start justify-between gap-3 bg-surface p-4 transition-colors hover:bg-surface-2"
              >
                <span>
                  <span className="block font-medium">{p.name}</span>
                  <span className="block text-xs text-fg-subtle">{p.note}</span>
                </span>
                <ReleaseBadge release={p.release} />
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-4 font-medium">Deploy targets</h3>
          <div className="grid gap-4">
            {TARGETS.map((t) => (
              <div key={t.tier} className="reveal rounded-xl border border-border bg-surface p-5">
                <p className="font-medium">{t.tier}</p>
                <p className="mt-1 text-sm text-fg-muted">{t.how}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {t.names.map((n) => (
                    <li
                      key={n.name}
                      className="inline-flex items-center gap-2 rounded-full border border-border bg-bg-subtle py-1 pr-1 pl-3 text-sm"
                    >
                      {n.name} <ReleaseBadge release={n.release} />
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
