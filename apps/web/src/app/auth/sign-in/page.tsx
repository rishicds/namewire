import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SignIn } from './sign-in'

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false },
}

export default function SignInPage() {
  return (
    <div className="mx-auto grid max-w-md gap-8 px-5 pt-[calc(var(--bar-space)+4rem)] pb-24">
      <header>
        <h1 className="text-display-sm font-medium">Sign in to connect your domain</h1>
        <p className="mt-2 text-fg-muted">
          No password to make. We only use your email to keep your settings.
        </p>
      </header>
      <Suspense>
        <SignIn />
      </Suspense>
    </div>
  )
}
