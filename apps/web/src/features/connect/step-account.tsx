'use client'

import { CircleCheckBig, ExternalLink, KeyRound, Lock, MousePointerClick } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, Field, Input } from '@/design-system'
import { connectAccount } from '@/lib/connect-service'
import { companyById, type DomainCompany, UNKNOWN_COMPANY } from './catalog'
import type { Action, WizardState } from './machine'

type Dispatch = (a: Action) => void

export function StepAccount({ state, dispatch }: { state: WizardState; dispatch: Dispatch }) {
  const company = companyById(state.companyId) ?? UNKNOWN_COMPANY

  if (state.accountLabel) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-success/30 bg-success/10 p-4">
        <CircleCheckBig aria-hidden className="size-5 text-success" />
        <p>
          <span className="font-medium">Connected to {state.accountLabel}.</span>{' '}
          <span className="text-fg-muted">Next, check what will change.</span>
        </p>
      </div>
    )
  }

  if (company.method === 'oauth') return <OAuthCard company={company} dispatch={dispatch} />
  if (company.method === 'token') return <TokenCard company={company} dispatch={dispatch} />
  return <ManualCard company={company} dispatch={dispatch} />
}

function useConnect(dispatch: Dispatch) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  async function run(fn: () => Promise<{ label: string }>) {
    setBusy(true)
    setError(undefined)
    try {
      const account = await fn()
      dispatch({ type: 'accountConnected', label: account.label })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That didn’t work. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

function OAuthCard({ company, dispatch }: { company: DomainCompany; dispatch: Dispatch }) {
  const { busy, error, run } = useConnect(dispatch)
  return (
    <Card variant="hairline" className="grid max-w-xl gap-5 p-6">
      <div className="flex items-start gap-3">
        <MousePointerClick aria-hidden className="mt-0.5 size-5 text-accent" />
        <div>
          <p className="font-medium">One click, on {company.name}’s own page</p>
          <p className="mt-1 text-sm text-fg-muted">
            {company.name} asks you to approve access. You choose which domains we can change, and you can
            take access back any time.
          </p>
        </div>
      </div>
      <Button
        size="lg"
        loading={busy}
        onClick={() => run(() => connectAccount({ method: 'oauth', companyId: company.id }, company.name))}
      >
        Connect {company.name}
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </Card>
  )
}

function TokenCard({ company, dispatch }: { company: DomainCompany; dispatch: Dispatch }) {
  const { busy, error, run } = useConnect(dispatch)
  const [token, setToken] = useState('')
  return (
    <Card variant="hairline" className="grid max-w-xl gap-6 p-6">
      <div className="flex items-start gap-3">
        <KeyRound aria-hidden className="mt-0.5 size-5 text-accent" />
        <div>
          <p className="font-medium">{company.name} uses an access key</p>
          <p className="mt-1 text-sm text-fg-muted">
            Three short steps. We test the key the moment you paste it.
          </p>
        </div>
      </div>
      <ol className="grid gap-5">
        <li className="grid gap-2">
          <span className="text-sm font-medium">1. Open {company.name}’s key page</span>
          <a
            href={company.tokenUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1.5 text-sm text-accent underline-offset-4 hover:underline"
          >
            {company.tokenUrl?.replace(/^https:\/\//, '')} <ExternalLink aria-hidden className="size-3.5" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </li>
        <li className="grid gap-2">
          <span className="text-sm font-medium">2. Make a key with these permissions</span>
          <ul className="grid gap-1.5">
            {company.permissions?.map((p) => (
              <li key={p} className="flex gap-2 text-sm text-fg-muted">
                <CircleCheckBig aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" /> {p}
              </li>
            ))}
          </ul>
        </li>
        <li>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              run(() => connectAccount({ method: 'token', companyId: company.id, token }, company.name))
            }}
          >
            <Field
              label="3. Paste the key here"
              error={error}
              hint="Stored encrypted. You can remove it any time."
            >
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  type="password"
                  aria-describedby={describedBy}
                  aria-invalid={invalid || undefined}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono"
                  leading={<Lock className="size-4" />}
                />
              )}
            </Field>
            <Button type="submit" loading={busy} disabled={!token.trim()} className="w-fit">
              Test and connect
            </Button>
          </form>
        </li>
      </ol>
    </Card>
  )
}

function ManualCard({ company, dispatch }: { company: DomainCompany; dispatch: Dispatch }) {
  const { busy, run } = useConnect(dispatch)
  return (
    <Card variant="hairline" className="grid max-w-xl gap-5 p-6">
      <div>
        <p className="font-medium">We’ll walk you through it</p>
        <p className="mt-1 text-sm text-fg-muted">
          {company.name === UNKNOWN_COMPANY.name ? 'Your domain company' : company.name} doesn’t let apps make
          changes for you. On the next screen we show exactly what to copy, one thing at a time, and check
          each one as you go.
        </p>
      </div>
      <Button
        className="w-fit"
        loading={busy}
        onClick={() =>
          run(() =>
            connectAccount(
              { method: 'manual', companyId: company.id },
              company.name === UNKNOWN_COMPANY.name ? 'step-by-step mode' : `${company.name} (step by step)`,
            ),
          )
        }
      >
        Continue step by step
      </Button>
    </Card>
  )
}
