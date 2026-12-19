import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { Badge, buttonStyles, CopyButton } from '@/design-system'
import { HeroDemo } from './hero-demo'

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      {/* Backdrop: dot grid, an accent spotlight, film grain. */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-dots mask-fade" />
        <div className="absolute -top-40 left-1/2 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--glow),transparent)] blur-2xl" />
        <div className="absolute inset-0 bg-noise opacity-[0.04] mix-blend-overlay" />
      </div>

      <div className="mx-auto max-w-6xl px-5 pt-20 pb-24 sm:pt-28">
        <div className="mx-auto max-w-4xl text-center">
          <Badge tone="accent" dot className="motion-safe:animate-[reveal-up_0.6s_var(--ease-out-expo)_both]">
            Open source · MIT · CLI, web app and MCP
          </Badge>
          <h1
            id="hero-title"
            className="mt-6 text-display-xl font-semibold motion-safe:animate-[reveal-up_0.8s_var(--ease-out-expo)_0.05s_both]"
          >
            Point any domain at any site.{' '}
            <span className="font-serif font-normal tracking-tight italic text-gradient">One yes.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-fg-muted sm:text-xl motion-safe:animate-[reveal-up_0.8s_var(--ease-out-expo)_0.12s_both]">
            namewire wires your domain to Vercel, Lovable, a VPS or anywhere else, then waits until HTTPS is
            live. Plain words for people who have never heard of DNS. A free CLI and MCP server for developers
            who live in the terminal.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3 motion-safe:animate-[reveal-up_0.8s_var(--ease-out-expo)_0.2s_both]">
            <Link href="/connect" className={buttonStyles({ size: 'lg' })}>
              Connect a domain <ArrowRight aria-hidden />
            </Link>
            <div className="flex h-12 items-center gap-1 rounded-lg border border-border bg-surface/70 pr-1.5 pl-4 font-mono text-sm backdrop-blur">
              <span aria-hidden className="text-accent">
                $
              </span>
              <span className="mr-2">npx namewire connect</span>
              <CopyButton value="npx namewire connect" label="Copy command" className="hover:bg-surface-2" />
            </div>
          </div>
        </div>

        <div className="relative mt-20 motion-safe:animate-[reveal-up_1s_var(--ease-out-expo)_0.3s_both]">
          <div
            aria-hidden
            className="absolute -inset-x-10 -inset-y-8 -z-10 rounded-[2.5rem] bg-[radial-gradient(60%_60%_at_50%_50%,var(--glow),transparent)]"
          />
          <HeroDemo />
        </div>
      </div>
    </section>
  )
}
