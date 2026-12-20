'use client'

import { describePlan, explainRecord, formatChange, type Plan, relativeName } from '@rishicds/namewire-core'
import { ArrowRight, Check, LoaderCircle, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, Card, CopyButton } from '@/design-system'
import { planConnect } from '@/lib/connect-service'
import { companyById } from './catalog'
import { Details, RawLines } from './details'
import { buildPlan, type PlanResult, planInput, type WizardState } from './machine'

export function StepPlan({ state, onConnect }: { state: WizardState; onConnect: (r: PlanResult) => void }) {
  // One plan per visit to this step: stable id + timestamp, rebuilt only when answers change.
  const [stamp] = useState(() => ({ id: crypto.randomUUID(), now: new Date() }))
  const company = companyById(state.companyId)
  const manual = !company || company.method === 'manual'
  const local = buildPlan(state, stamp.id, stamp.now)
  // With a linked account the server builds the real plan from the live settings.
  const [server, setServer] = useState<{ plan?: Plan; error?: string }>()
  const input = JSON.stringify(planInput(state))
  // A failed apply (say, settings changed meanwhile) rebuilds the plan from the live settings.
  // biome-ignore lint/correctness/useExhaustiveDependencies: state.error is the trigger for that rebuild
  useEffect(() => {
    if (manual || state.followUp) return
    let live = true
    setServer(undefined)
    planConnect(JSON.parse(input)).then(
      (plan) => live && setServer({ plan }),
      (e: Error) => live && setServer({ error: e.message }),
    )
    return () => {
      live = false
    }
  }, [manual, input, state.followUp, state.error])

  const result: PlanResult = state.followUp
    ? { plan: state.followUp }
    : manual
      ? local
      : server?.error
        ? { problem: { message: server.error, details: '' } }
        : { plan: server?.plan }

  if (!manual && !state.followUp && !server) {
    return (
      <p className="flex items-center gap-2 text-fg-muted" role="status">
        <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" /> Reading your current
        settings…
      </p>
    )
  }

  if (result.problem) {
    return (
      <div className="grid max-w-xl gap-3 rounded-lg border border-warning/40 bg-warning/10 p-5">
        <p className="flex gap-2 font-medium">
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />{' '}
          {result.problem.message}
        </p>
        {result.problem.details ? (
          <Details>
            <RawLines lines={[result.problem.details]} />
          </Details>
        ) : null}
      </div>
    )
  }
  const plan = result.plan
  if (!plan) return null
  const summary = describePlan(plan)
  const records = plan.changes.flatMap((c) =>
    c.action === 'create' ? [c.record] : c.action === 'update' ? [c.to] : [],
  )

  return (
    <div className="grid max-w-2xl gap-6">
      {state.error ? (
        <p role="alert" className="flex gap-2 rounded-lg border border-danger/40 bg-danger/10 p-4 text-sm">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" /> {state.error}
        </p>
      ) : null}
      {state.followUp ? (
        <p className="text-fg-muted">
          {plan.target?.name ?? 'The platform'} needs one more setting to confirm you own {plan.domain}.
        </p>
      ) : null}
      <Card variant="hairline" className="grid gap-6 p-6 sm:p-8">
        <p className="text-2xl leading-tight font-medium sm:text-3xl">
          {summary.headline.replace(/\.$/, '')}
        </p>
        <ul className="grid gap-2">
          {summary.notes.map((n) => (
            <li key={n} className="flex gap-2 text-fg-muted">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" /> {n}
            </li>
          ))}
          {plan.warnings.map((w) => (
            <li key={w} className="flex gap-2 text-warning">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /> {w}
            </li>
          ))}
          <li className="flex gap-2 text-fg-muted">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" /> We save how things were
            first, so this can be undone.
          </li>
        </ul>
        <div className="flex flex-wrap items-center gap-4">
          <Button size="lg" onClick={() => onConnect(result)}>
            Connect <ArrowRight aria-hidden />
          </Button>
          <span className="text-sm text-fg-subtle">Nothing changes until you press it.</span>
        </div>
        <Details>
          <div className="grid gap-2">
            <RawLines lines={[...plan.changes.map(formatChange), '', summary.counts]} />
          </div>
        </Details>
      </Card>

      {manual ? (
        <Card className="grid gap-4 p-6">
          <div>
            <p className="font-medium">Copy these into {company?.name ?? 'your domain company'}</p>
            <p className="mt-1 text-sm text-fg-muted">
              Open its settings page for {plan.domain}, add each one below, then press Connect and we’ll check
              them.
            </p>
          </div>
          <Details summary={`Show me what to copy (${records.length})`}>
            <ol className="grid gap-3">
              {records.map((r, i) => (
                <li
                  key={`${r.type}${r.name}${r.content}`}
                  className="grid gap-2 rounded-lg border border-border p-4"
                >
                  <p className="text-sm text-fg-muted">
                    {i + 1}. {explainRecord(r, plan.zone)}
                  </p>
                  <CopyRow label="Type" value={r.type} />
                  <CopyRow label="Name" value={relativeName(r.name, plan.zone)} />
                  <CopyRow label="Value" value={r.content} />
                </li>
              ))}
            </ol>
          </Details>
        </Card>
      ) : null}
    </div>
  )
}

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-md bg-bg-subtle py-1 pr-1 pl-3">
      <span className="w-12 shrink-0 text-xs text-fg-subtle">{label}</span>
      <code className="min-w-0 flex-1 truncate font-mono text-sm">{value}</code>
      <CopyButton value={value} label={`Copy ${label.toLowerCase()}`} className="hover:bg-surface-2" />
    </div>
  )
}
