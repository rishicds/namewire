import { Eye, History, KeyRound, Radar, ShieldCheck, Waypoints } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn, Lottie } from '@/design-system'
import verify from './lottie/verify.lottie.json'
import { Section } from './section'
import { SwipeRow } from './swipe-row'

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
    <div
      className={cn(
        'flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 max-md:p-5',
        className,
      )}
    >
      <span aria-hidden className="text-fg-subtle [&_svg]:size-[18px] [&_svg]:stroke-[1.5]">
        {icon}
      </span>
      <div>
        <h3 className="font-medium">{title}</h3>
        <p className="mt-1.5 text-sm text-fg-muted">{body}</p>
      </div>
      {children ? <div className="mt-auto pt-2">{children}</div> : null}
    </div>
  )
}

const Mono = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div
    className={cn(
      'rounded-md border border-white/10 bg-term-bg p-4 font-mono text-xs leading-6 text-term-fg [color-scheme:dark] sm:text-[0.8125rem]',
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
      title="The one rule: show the plan, then wait for yes"
      lede="Domains carry email, verification records and years of hand-made setup. namewire is designed around never breaking a working site."
    >
      <SwipeRow label="safety feature" className="grid gap-4 md:grid-cols-3">
        <Tile
          icon={<Eye />}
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
          icon={<ShieldCheck />}
          title="Adopts live sites with zero changes"
          body="Already set up by hand? It reads, agrees, and writes nothing but a local lockfile."
        >
          <p className="font-mono text-sm text-accent">No changes. Adopting shop.com.</p>
        </Tile>
        <Tile
          icon={<Waypoints />}
          title="Leaves your other records alone"
          body="Your MX, verification TXT and other subdomains stay as they are. The one exception, an old record already on the name you’re connecting, is flagged in the plan for your yes."
        />
        <Tile
          icon={<History />}
          title="Snapshot and undo for every change"
          body="The zone is saved before each apply, so any change can be restored through the same plan-and-confirm flow."
        />
        <Tile
          icon={<KeyRound />}
          title="Keys stay in your OS keychain"
          body="The CLI never sends your keys to our servers. Every path asks for the narrowest scope a provider offers."
        />
        <Tile
          icon={<Radar />}
          title="Authoritative DNS checks"
          body="Verify skips cached resolvers and asks the domain’s own nameservers, checks CAA allows the certificate issuer, then waits for HTTPS to answer 200."
          className="md:col-span-3"
        >
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-md border border-border bg-bg-subtle px-6 py-5 max-md:gap-y-3 max-md:p-4">
            <Lottie data={verify} className="size-14 shrink-0" />
            <ol className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-fg-muted sm:text-sm">
              {['ns1.cloudflare.com answers', 'CAA allows the issuer', 'certificate issued', 'HTTPS 200'].map(
                (c) => (
                  <li key={c}>
                    <span className="text-success">✓</span> {c}
                  </li>
                ),
              )}
            </ol>
          </div>
        </Tile>
      </SwipeRow>
    </Section>
  )
}
