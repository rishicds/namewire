import type { Metadata } from 'next'
import Link from 'next/link'
import { ConnectWizard } from '@/features/connect/wizard'

export const metadata: Metadata = {
  title: 'Connect your domain',
  description:
    'Point your domain at your site in five short steps. Every change is shown first, and nothing moves until you say yes.',
  alternates: { canonical: '/connect' },
  openGraph: {
    type: 'website',
    siteName: 'namewire',
    locale: 'en_US',
    url: '/connect',
    title: 'Connect your domain',
    description:
      'Point your domain at your site in five short steps. Every change is shown first, and nothing moves until you say yes.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Connect your domain',
    description:
      'Point your domain at your site in five short steps. Every change is shown first, and nothing moves until you say yes.',
  },
}

export default function ConnectPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-[calc(var(--bar-space)+3rem)] pb-24 sm:pt-[calc(var(--bar-space)+4rem)]">
      <h1 className="sr-only">Connect your domain to your site</h1>
      <p className="mb-8 text-right text-sm">
        <Link href="/connections" className="text-fg-muted underline-offset-4 hover:text-fg hover:underline">
          Your linked accounts
        </Link>
      </p>
      <ConnectWizard />
    </div>
  )
}
