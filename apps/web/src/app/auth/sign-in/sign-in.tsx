'use client'

import { Mail } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Button, Card, Field, Input } from '@/design-system'
import { authClient } from '@/lib/auth-client'

/** Google, or a one-time code by email. Both land back where the user was going. */
export function SignIn() {
  const params = useSearchParams()
  // Only same-site paths: never bounce to another origin after sign-in.
  const raw = params.get('next') ?? '/connect'
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/connect'
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function run(fn: () => Promise<{ error?: { message?: string } | null } | undefined>) {
    setBusy(true)
    setError(undefined)
    try {
      const res = await fn()
      if (res?.error) throw new Error(res.error.message ?? 'That didn’t work.')
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work. Try again.')
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card variant="hairline" className="grid gap-6 p-6">
      <Button
        size="lg"
        variant="secondary"
        loading={busy && !email}
        onClick={() =>
          run(() =>
            authClient.signIn.social({ provider: 'google', callbackURL: `${window.location.origin}${next}` }),
          )
        }
      >
        Continue with Google
      </Button>

      <div className="flex items-center gap-3 text-xs text-fg-subtle">
        <span className="h-px flex-1 bg-border" /> or use your email{' '}
        <span className="h-px flex-1 bg-border" />
      </div>

      {sent ? (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await run(() => authClient.signIn.emailOtp({ email, otp: code.trim() })))
              window.location.assign(next)
          }}
        >
          <Field label={`The code we sent to ${email}`} error={error}>
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-describedby={describedBy}
                aria-invalid={invalid || undefined}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="font-mono tracking-widest"
              />
            )}
          </Field>
          <Button type="submit" loading={busy} disabled={!code.trim()} className="w-fit">
            Sign in
          </Button>
        </form>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (await run(() => authClient.emailOtp.sendVerificationOtp({ email, type: 'sign-in' })))
              setSent(true)
          }}
        >
          <Field label="Email" error={error}>
            {({ id, describedBy, invalid }) => (
              <Input
                id={id}
                type="email"
                autoComplete="email"
                aria-describedby={describedBy}
                aria-invalid={invalid || undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leading={<Mail className="size-4" />}
              />
            )}
          </Field>
          <Button type="submit" loading={busy} disabled={!email.includes('@')} className="w-fit">
            Email me a code
          </Button>
        </form>
      )}
    </Card>
  )
}
