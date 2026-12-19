import { Eye, History, KeyRound, Radar, ShieldCheck, Waypoints } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn, SpotlightCard } from '@/design-system'
import { Em, Section } from './section'

function Tile({
  icon,
  title,
  body,
  className,
  children,
}: {
  icon: ReactNode
  title: string
  body: string
  className?: string
  children?: ReactNode
}) {
  return (
    <SpotlightCard className={cn('reveal flex flex-col gap-5 p-6', className)}>
      <span
        aria-hidden
        className="flex size-10 items-center justify-center rounded-lg border border-accent-line bg-accent-soft text-accent"
      >
        {icon}
      </span>
      <div>
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
        <p className="mt-1.5 text-sm text-fg-muted">{body}</p>
      </div>
      {children ? <div className="mt-auto">{children}</div> : null}
    </SpotlightCard>
  )
}

const Mono = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div
    className={cn(
      'rounded-lg border border-white/10 bg-term-bg p-4 font-mono text-xs leading-6 text-term-fg [color-scheme:dark]',
      className,
    )}
  >
    {children}
  </div>
)

export function SafetyBento() {
  return (
    <Section
      id="safety"
      eyebrow="Built not to break things"
      title={
        <>
          The one rule: show the plan, then <Em>wait</Em> for yes
        </>
      }
      lede="Domains carry email, verification records and years of hand-made setup. namewire is designed around never breaking a working site."
    >
      <div className="grid gap-4 md:grid-cols-3">
        <Tile
          icon={<Eye className="size-5" />}
          title="Shows the plan first"
          body="Every change is listed before anything happens, in plain words or Terraform-style lines."
          className="md:col-span-2"
        >
          <Mono>
            <span className="text-term-add">+ CNAME app.rishipaul.com → 76a1.vercel-dns-017.com</span>
            <br />
            <span className="text-term-dim">create 1 · update 0 · delete 0</span>
            <br />
            <span className="text-term-accent">?</span> Apply this plan?{' '}
            <span className="text-term-accent">› yes</span>
          </Mono>
        </Tile>
        <Tile
          icon={<ShieldCheck className="size-5" />}
          title="Adopts live sites with zero changes"
          body="Already set up by hand? It reads, agrees, and writes nothing but a local lockfile."
        >
          <p className="font-mono text-sm text-accent">No changes. Adopting shop.com.</p>
        </Tile>
        <Tile
          icon={<Waypoints className="size-5" />}
          title="Never touches records it didn’t create"
          body="Your MX, verification TXT and other subdomains stay exactly as they are. Only lockfile records are managed."
        />
        <Tile
          icon={<History className="size-5" />}
          title="Snapshot + undo for every change"
          body="The zone is saved before each apply, so any change can be restored through the same plan-and-confirm flow."
        />
        <Tile
          icon={<KeyRound className="size-5" />}
          title="Keys stay in your OS keychain"
          body="The CLI never sends your keys to our servers. Every path asks for the narrowest scope a provider offers."
        />
        <Tile
          icon={<Radar className="size-5" />}
          title="Authoritative DNS checks"
          body="Verify skips cached resolvers and asks the domain’s own nameservers, checks CAA allows the certificate issuer, then waits for HTTPS to answer 200."
          className="md:col-span-3"
        >
          <div className="relative flex h-28 items-center overflow-hidden rounded-lg border border-border bg-bg-subtle">
            <div aria-hidden className="absolute left-12 grid place-items-center">
              {[0, 0.8, 1.6].map((d) => (
                <span
                  key={d}
                  className="ripple-ring absolute size-16 rounded-full border border-accent"
                  style={{ animationDelay: `${d}s` }}
                />
              ))}
              <span className="size-3 rounded-full bg-accent shadow-glow" />
            </div>
            <ol className="ml-32 flex flex-wrap gap-x-6 gap-y-2 pr-6 font-mono text-xs text-fg-muted sm:text-sm">
              <li>
                <span className="text-success">✓</span> ns1.cloudflare.com answers
              </li>
              <li>
                <span className="text-success">✓</span> CAA allows the issuer
              </li>
              <li>
                <span className="text-success">✓</span> certificate issued
              </li>
              <li>
                <span className="text-success">✓</span> HTTPS 200
              </li>
            </ol>
          </div>
        </Tile>
      </div>
    </Section>
  )
}
