import { ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { buttonStyles, CodeBlock, cn } from '@/design-system'
import { logoFor } from '@/features/site/brand-logos'
import { Section } from './section'
import { SwipeRow } from './swipe-row'

/** Real forum threads, summarised. Values in the diagrams are placeholders (example.com). */

function Mark({ name }: { name: string }) {
  const logo = logoFor(name)
  return (
    <span className="inline-flex items-center gap-1.5">
      {logo ? (
        <svg viewBox={logo.viewBox} aria-hidden className="size-3.5 fill-current">
          <path d={logo.path} fillRule={logo.evenOdd ? 'evenodd' : undefined} />
        </svg>
      ) : null}
      {name}
    </span>
  )
}

const Pill = ({ children, tone = 'warn' }: { children: ReactNode; tone?: 'warn' | 'new' }) => (
  <span
    className={cn(
      'shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-xs',
      tone === 'warn' ? 'border-term-warn/50 text-term-warn' : 'border-violet-400/50 text-violet-300',
    )}
  >
    {children}
  </span>
)

/** Three columns of a DNS record: type, host, value. */
const Row = ({ cells, className }: { cells: [string, string, string]; className?: string }) => (
  <div className={cn('grid grid-cols-[4.5rem_3rem_minmax(0,1fr)] gap-2', className)}>
    {cells.map((c) => (
      <span key={c} className="truncate">
        {c}
      </span>
    ))}
  </div>
)

function Story(props: {
  window: string
  diagram: ReactNode
  fix: [ReactNode, ReactNode]
  from: string
  to: string
  pill: ReactNode
  title: string
  body: string
  href: string
  forum: string
  /** The narrow cards: a smaller diagram, as in a thumbnail. */
  compact?: boolean
  className?: string
}) {
  return (
    <article
      className={cn(
        'flex flex-col overflow-hidden rounded-lg border border-border bg-surface',
        props.className,
      )}
    >
      <div
        aria-hidden
        className={cn(
          'bg-term-bg font-mono text-term-fg [color-scheme:dark]',
          props.compact ? 'text-[0.6875rem] leading-5' : 'text-xs leading-6',
        )}
      >
        <div className="flex h-8 items-center border-b border-white/5 px-3">
          <span className="flex gap-1.5">
            <i className="size-2 rounded-full bg-white/15" />
            <i className="size-2 rounded-full bg-white/15" />
            <i className="size-2 rounded-full bg-white/15" />
          </span>
          <span className="flex-1 truncate pr-8 text-center text-term-dim">{props.window}</span>
        </div>
        <div className="min-h-44 p-4">{props.diagram}</div>
        <div className="border-t border-white/5 px-4 py-3">
          <p className="text-term-dim">$ npx namewire connect</p>
          <p className="flex justify-between gap-3">
            <span className="truncate">{props.fix[0]}</span>
            <span className="shrink-0 text-term-accent">{props.fix[1]}</span>
          </p>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6 max-md:p-5">
        <div className="flex items-center justify-between gap-3 text-sm text-fg-muted">
          <span className="flex min-w-0 items-center gap-2">
            <Mark name={props.from} />
            <ArrowRight aria-hidden className="size-3.5 text-fg-subtle" />
            <Mark name={props.to} />
          </span>
          {props.pill}
        </div>
        <h3 className="mt-4 text-lg font-medium">{props.title}</h3>
        <p className="mt-2 text-fg-muted">{props.body}</p>
        <a
          href={props.href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex items-center gap-1 pt-6 text-sm text-fg-subtle hover:text-fg"
        >
          Read the thread on {props.forum} <ArrowUpRight aria-hidden className="size-3.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </article>
  )
}

export function RealStories() {
  return (
    <Section
      id="stories"
      eyebrow="It’s not just you"
      title="Connecting a domain shouldn’t take days"
      lede="Every week, people post the same story on platform forums: the site works, the domain doesn’t, and nobody can say why. These are real threads, summarised."
    >
      <SwipeRow label="story" className="grid gap-4 md:grid-cols-6">
        <Story
          className="md:col-span-3"
          window="Waiting for DNS…"
          diagram={
            <>
              <p className="mb-3 flex items-center justify-between text-term-dim">
                GoDaddy · DNS for example.com <Pill>Day 4</Pill>
              </p>
              <Row cells={['A', '@', '76.76.21.21']} />
              <Row cells={['CNAME', 'www', 'cname.vercel-dns.com']} />
              <Row cells={['NS', '@', 'ns1.vercel-dns.com (also set)']} className="mt-1 text-term-warn" />
              <p className="mt-3 text-term-del">Two methods at once. Neither is live.</p>
              <p className="text-term-dim">Vercel: Invalid Configuration · day 4</p>
            </>
          }
          fix={[<span key="a">~ one method, applied cleanly</span>, 'live on HTTPS']}
          from="GoDaddy"
          to="Vercel"
          pill={<Pill>4 days</Pill>}
          title="Added the records. Waited 4 days. Still broken."
          body="They followed the A/CNAME steps, then switched nameservers too. Registrar support said everything looked fine. Neither setup was actually live."
          href="https://community.vercel.com/t/next-js-domain-not-resolving-after-updating-a-cname-records-and-nameservers-on-godaddy/34454"
          forum="Vercel Community"
        />
        <Story
          className="md:col-span-3"
          window="Settings → Domains"
          diagram={
            <>
              <p className="mb-3 flex items-center justify-between font-sans text-sm font-medium">
                Add these records at your DNS provider <Pill tone="new">First site</Pill>
              </p>
              <Row cells={['A', '@', '216.198.79.1']} />
              <Row cells={['CNAME', 'www', 'a1b2c3d4.vercel-dns-017.com']} />
              <p className="mt-4 font-sans text-sm text-violet-300">
                DNS provider? Record type? What goes in “@”?
              </p>
              <p className="font-sans text-term-dim italic">“I’m brand new to making websites…”</p>
            </>
          }
          fix={[
            <span key="a" className="text-term-add">
              + Point example.com at your Vercel site
            </span>,
            'yes ›',
          ]}
          from="Any registrar"
          to="Vercel"
          pill={<Pill tone="new">First site</Pill>}
          title="“I’m brand new to making websites.”"
          body="Their first site was deployed and working. Then came a screen of record types, hosts and values, with no idea where any of it goes."
          href="https://community.vercel.com/t/vercel-invalid-configuration-error-when-setting-up-custom-domain-dns-records/35914"
          forum="Vercel Community"
        />
        <Story
          className="md:col-span-2"
          compact
          window="dig example.com A"
          diagram={
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="mb-2 text-term-dim">Namecheap dashboard</p>
                <p>A @ 216.198.79.1</p>
              </div>
              <div>
                <p className="mb-2 text-term-dim">What the internet sees</p>
                <p>A @ 216.198.79.1</p>
                <p className="rounded border border-term-del/60 px-1 text-term-del">A @ 192.64.119.62</p>
                <p className="text-term-del">↑ not in the dashboard</p>
              </div>
              <p className="col-span-2 mt-2 font-sans">One record you can’t see breaks the whole site.</p>
            </div>
          }
          fix={[
            <span key="a" className="text-term-del">
              - A @ 192.64.119.62 (leftover)
            </span>,
            'shown first',
          ]}
          from="Namecheap"
          to="Vercel"
          pill={<Pill>1+ week</Pill>}
          title="A record they couldn’t see broke the site."
          body="The dashboard showed one A record. The internet saw two. A leftover default kept the domain invalid for over a week."
          href="https://community.vercel.com/t/vercel-domain-showing-invalid-configuration/42926"
          forum="Vercel Community"
        />
        <Story
          className="md:col-span-2"
          compact
          window="Railway · Waiting for DNS update"
          diagram={
            <>
              <p className="mb-2 text-term-dim">TXT record · Host</p>
              <p className="truncate rounded border border-white/10 bg-white/5 px-2 py-1">
                _railway-verify<span className="text-term-del line-through">.example.com</span>
              </p>
              <p className="mt-2 text-term-dim">
                The registrar adds the domain for you. Typing it too makes
                _railway-verify.example.com.example.com
              </p>
              <p className="mt-3 font-sans">Right value. Wrong place. Certificate never issues.</p>
            </>
          }
          fix={[
            <span key="a" className="text-term-add">
              + TXT _railway-verify railway-verify=…
            </span>,
            'exact',
          ]}
          from="Namecheap"
          to="Railway"
          pill={<Pill>4+ days</Pill>}
          title="Right value, wrong place. Days lost to one field."
          body="The verification TXT was correct, but the host name repeated the domain. The certificate never issued, and nothing said why."
          href="https://station.railway.com/questions/custom-domain-ssl-certificate-stuck-on-ab64b1be"
          forum="Railway Central Station"
        />
        <Story
          className="md:col-span-2"
          compact
          window="Which DNS is live?"
          diagram={
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded border border-dashed border-white/20 p-2 text-term-dim">
                  <p className="mb-1">Netlify DNS zone</p>
                  <p className="truncate">A @ 75.2.60.5</p>
                  <p className="truncate">CNAME www site.netlify.app</p>
                  <p className="text-term-del">inactive</p>
                </div>
                <div className="rounded border border-term-add/60 p-2">
                  <p className="mb-1 text-term-dim">GoDaddy nameservers</p>
                  <p className="truncate">ns73.domaincontrol.com</p>
                  <p className="truncate">ns74.domaincontrol.com</p>
                  <p className="text-term-add">live</p>
                </div>
              </div>
              <p className="mt-3 font-sans">Records went into the zone nobody is reading.</p>
              <p className="text-term-dim">Built with Bolt · hosted on Netlify · SSL error</p>
            </>
          }
          fix={[
            <span key="a" className="text-term-add">
              ✓ Records written where DNS actually lives
            </span>,
            '',
          ]}
          from="GoDaddy"
          to="Netlify"
          pill={<Pill>SSL errors</Pill>}
          title="Built with AI. Broken by DNS."
          body="A Bolt app went live on Netlify. Its records went into a DNS zone that wasn’t in use, so the site threw SSL errors."
          href="https://answers.netlify.com/t/having-ongoing-issues-related-to-dns/155543"
          forum="Netlify Support Forums"
        />
      </SwipeRow>
      <p className="mt-8 text-sm text-fg-subtle">
        Five of 70 threads like these from the Vercel, Netlify, Railway, Render and Fly.io forums.
      </p>
      <div className="mt-6 grid gap-8 rounded-lg border border-border-strong bg-surface p-8 max-md:p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <p className="text-display-sm font-medium">
            namewire shows every record it will change,{' '}
            <span className="text-accent">then waits for your yes.</span>
          </p>
          <ul className="mt-6 grid gap-2.5 text-fg-muted sm:grid-cols-2">
            {[
              'Finds where your DNS actually lives',
              'Writes the exact names and values your platform asks for',
              'Checks the live DNS, not just the dashboard',
              'Checks until the site is live on HTTPS',
            ].map((v) => (
              <li key={v} className="flex gap-2">
                <Check aria-hidden className="mt-1 size-4 shrink-0 text-accent" />
                {v}
              </li>
            ))}
          </ul>
        </div>
        <div className="grid gap-3 md:w-72">
          <CodeBlock code="npx namewire connect" label="terminal" prompt />
          <Link href="/connect" className={buttonStyles({ className: 'w-full' })}>
            Or connect in your browser <ArrowRight aria-hidden />
          </Link>
        </div>
      </div>
    </Section>
  )
}
