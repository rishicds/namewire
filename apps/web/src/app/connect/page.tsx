import type { Metadata } from 'next'
import { ConnectWizard } from '@/features/connect/wizard'

export const metadata: Metadata = {
  title: 'Connect a domain',
  description: 'Point your domain at your site in a few plain-language steps. No technical knowledge needed.',
  alternates: { canonical: '/connect' },
  openGraph: {
    type: 'website',
    siteName: 'namewire',
    locale: 'en_US',
    url: '/connect',
    title: 'Connect a domain',
    description:
      'Point your domain at your site in a few plain-language steps. No technical knowledge needed.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Connect a domain',
    description:
      'Point your domain at your site in a few plain-language steps. No technical knowledge needed.',
  },
}

export default function ConnectPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-[calc(var(--bar-space)+3rem)] pb-24 sm:pt-[calc(var(--bar-space)+4rem)]">
      <h1 className="sr-only">Connect your domain to your site</h1>
      <ConnectWizard />
    </div>
  )
}
