import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { buttonStyles } from '@/design-system'
import { Mascot } from '@/features/site/mascot'

export const metadata: Metadata = { title: 'Not found' }

/** Any unmatched URL: the satellite, holding an unplugged wire. */
export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-xl justify-items-center px-5 pt-[calc(var(--bar-space)+4rem)] pb-28 text-center sm:pt-[calc(var(--bar-space)+6rem)]">
      <Mascot pose="lost" className="w-56 sm:w-64" />
      <p className="mt-8 font-mono text-sm text-fg-subtle">404</p>
      <h1 className="mt-3 text-display-sm font-medium">This page isn’t wired to anything</h1>
      <p className="mt-4 text-lg text-fg-muted">
        The link may be old, or the address has a small typo. Nothing on your domain changed.
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonStyles({ size: 'lg' })}>
          <ArrowLeft aria-hidden /> Back home
        </Link>
        <Link href="/docs#quickstart" className={buttonStyles({ size: 'lg', variant: 'outline' })}>
          Get started
        </Link>
      </div>
    </div>
  )
}
