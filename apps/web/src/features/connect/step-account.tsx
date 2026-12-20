'use client'

import { CircleCheckBig, ExternalLink, KeyRound, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, Card, Field, Input } from '@/design-system'
import { connectAccount, getPlugin, listConnections, type PluginInfo } from '@/lib/connect-service'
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

  if (company.method === 'token') return <TokenCard company={company} dispatch={dispatch} />
  return <ManualCard company={company} dispatch={dispatch} />
}

function TokenCard({ company, dispatch }: { company: DomainCompany; dispatch: Dispatch }) {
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
      <KeyForm
        pluginId={company.id}
        permissions={company.permissions}
        onLinked={(name) => dispatch({ type: 'accountConnected', label: name })}
      />
    </Card>
  )
}

/**
 * Guided key: deep link → what to tick → paste → tested on the server → stored encrypted.
 * Skips itself when this account is already linked. Shared by the site and account steps.
 */
export function KeyForm({
  pluginId,
  permissions,
  onLinked,
}: {
  pluginId: string
  permissions?: readonly string[]
  onLinked: (name: string) => void
}) {
  const [plugin, setPlugin] = useState<PluginInfo>()
  const [values, setValues] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  // biome-ignore lint/correctness/useExhaustiveDependencies: load once per plugin
  useEffect(() => {
    let live = true
    getPlugin(pluginId).then(
      (p) => live && setPlugin(p),
      (e) => live && setError(e.message),
    )
    listConnections().then(
      ({ connections }) => {
        const linked = connections.find((c) => c.pluginId === pluginId)
        if (live && linked) onLinked(linked.name)
      },
      () => {},
    )
    return () => {
      live = false
    }
  }, [pluginId])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(undefined)
    try {
      onLinked((await connectAccount(pluginId, values)).name)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That key didn’t work. Copy it again, all of it.')
    } finally {
      setBusy(false)
    }
  }

  if (!plugin) return error ? <p className="text-sm text-danger">{error}</p> : null
  const ready = plugin.fields.every((f) => f.optional || values[f.key]?.trim())

  return (
    <ol className="grid gap-5">
      <li className="grid gap-2">
        <span className="text-sm font-medium">1. Open {plugin.name}’s key page</span>
        {plugin.tokenUrl ? (
          <a
            href={plugin.tokenUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-1.5 text-sm text-accent underline-offset-4 hover:underline"
          >
            {plugin.tokenUrl.replace(/^https:\/\//, '')} <ExternalLink aria-hidden className="size-3.5" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        ) : null}
      </li>
      <li className="grid gap-2">
        <span className="text-sm font-medium">2. Make a key with these permissions</span>
        <ul className="grid gap-1.5">
          {(permissions ?? plugin.scopes ?? []).map((p) => (
            <li key={p} className="flex gap-2 text-sm text-fg-muted">
              <CircleCheckBig aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" /> {p}
            </li>
          ))}
        </ul>
      </li>
      <li>
        <form className="grid gap-3" onSubmit={submit}>
          <span className="text-sm font-medium">3. Paste it here</span>
          {plugin.fields.map((f, i) => (
            <Field
              key={f.key}
              label={`${f.label}${f.optional ? ' (optional)' : ''}`}
              error={i === plugin.fields.length - 1 ? error : undefined}
              hint={
                i === plugin.fields.length - 1 ? 'Stored encrypted. You can remove it any time.' : undefined
              }
            >
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  type={f.secret ? 'password' : 'text'}
                  aria-describedby={describedBy}
                  aria-invalid={invalid || undefined}
                  value={values[f.key] ?? ''}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono"
                  leading={f.secret ? <Lock className="size-4" /> : undefined}
                />
              )}
            </Field>
          ))}
          <Button type="submit" loading={busy} disabled={!ready} className="w-fit">
            Test and connect
          </Button>
        </form>
      </li>
    </ol>
  )
}

function ManualCard({ company, dispatch }: { company: DomainCompany; dispatch: Dispatch }) {
  const unknown = company.name === UNKNOWN_COMPANY.name
  return (
    <Card variant="hairline" className="grid max-w-xl gap-5 p-6">
      <div>
        <p className="font-medium">We’ll walk you through it</p>
        <p className="mt-1 text-sm text-fg-muted">
          {unknown ? 'Your domain company' : company.name} doesn’t let apps make changes for you yet. On the
          next screen we show exactly what to copy, one thing at a time, and check it as you go.
        </p>
      </div>
      <Button
        className="w-fit"
        onClick={() =>
          dispatch({
            type: 'accountConnected',
            label: unknown ? 'step-by-step mode' : `${company.name} (step by step)`,
          })
        }
      >
        Continue step by step
      </Button>
    </Card>
  )
}
