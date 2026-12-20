import type { Metadata } from 'next'
import { ConnectWizard } from '@/features/connect/wizard'

export const metadata: Metadata = {
  title: 'Web app preview (coming soon)',
  description:
    'A preview of the namewire web app, coming soon. To connect a domain today, run npx namewire connect.',
  alternates: { canonical: '/connect' },
  openGraph: {
    type: 'website',
    siteName: 'namewire',
    locale: 'en_US',
    url: '/connect',
    title: 'Web app preview (coming soon)',
    description:
      'A preview of the namewire web app, coming soon. To connect a domain today, run npx namewire connect.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Web app preview (coming soon)',
    description:
      'A preview of the namewire web app, coming soon. To connect a domain today, run npx namewire connect.',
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
