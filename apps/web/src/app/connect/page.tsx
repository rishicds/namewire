import type { Metadata } from 'next'
import { ConnectWizard } from '@/features/connect/wizard'

export const metadata: Metadata = {
  title: 'Connect a domain',
  description: 'Point your domain at your site in a few plain-language steps. No technical knowledge needed.',
}

export default function ConnectPage() {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-dots mask-fade"
      />
      <div className="mx-auto max-w-6xl px-5 pt-12 pb-24 sm:pt-16">
        <h1 className="sr-only">Connect your domain to your site</h1>
        <ConnectWizard />
      </div>
    </div>
  )
}
