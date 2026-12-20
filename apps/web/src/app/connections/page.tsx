import type { Metadata } from 'next'
import { Connections } from './connections'

export const metadata: Metadata = {
  title: 'Your linked accounts',
  robots: { index: false },
}

export default function ConnectionsPage() {
  return (
    <div className="mx-auto grid max-w-2xl gap-8 px-5 pt-[calc(var(--bar-space)+3rem)] pb-24">
      <header>
        <h1 className="text-display-sm font-medium">Your linked accounts</h1>
        <p className="mt-2 text-fg-muted">
          The keys namewire uses to make changes you approve. Each is stored encrypted, only for you. Removing
          one here does not change your site; also delete the key on the company’s own page to fully revoke
          it.
        </p>
      </header>
      <Connections />
    </div>
  )
}
