'use client'

import {
  CircleCheckBig,
  ExternalLink,
  Globe,
  LoaderCircle,
  Search,
  ShoppingBag,
  TriangleAlert,
} from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Badge, Button, buttonStyles, cn, Field, Input } from '@/design-system'
import { type LookupResult, looksLikeDomain, lookupDomain } from '@/lib/lookup'
import { BUY_AT, detectCompanies, priceFor, SUGGESTED_TLDS } from './catalog'
import type { Action, WizardState } from './machine'

type Dispatch = (a: Action) => void

export function StepDomain({ state, dispatch }: { state: WizardState; dispatch: Dispatch }) {
  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-2.5 sm:grid-cols-2">
        <legend className="sr-only">Do you have a domain?</legend>
        <Choice
          checked={state.hasDomain === true}
          onChange={() => dispatch({ type: 'hasDomain', value: true })}
          title="Yes, I have one"
          body="Type it and we’ll find where it lives."
          icon={<Globe className="size-4" />}
        />
        <Choice
          checked={state.hasDomain === false}
          onChange={() => dispatch({ type: 'hasDomain', value: false })}
          title="No, I need one"
          body="Search for a name and see what’s free."
          icon={<ShoppingBag className="size-4" />}
        />
      </fieldset>
      {state.hasDomain === true ? <HaveDomain state={state} dispatch={dispatch} /> : null}
      {state.hasDomain === false ? <FindDomain state={state} dispatch={dispatch} /> : null}
    </div>
  )
}

function Choice(props: {
  checked: boolean
  onChange: () => void
  title: string
  body: string
  icon: ReactNode
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer gap-3 rounded-lg border p-4 transition-[border-color,background-color] duration-(--duration-fast)',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
        props.checked ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong',
      )}
    >
      <input
        type="radio"
        name="has-domain"
        className="sr-only"
        checked={props.checked}
        onChange={props.onChange}
      />
      <span
        aria-hidden
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-md',
          props.checked ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-fg-muted',
        )}
      >
        {props.icon}
      </span>
      <span>
        <span className="block font-medium">{props.title}</span>
        <span className="block text-sm text-fg-subtle">{props.body}</span>
      </span>
    </label>
  )
}

/** Debounced lookups that cancel when the input changes. */
function useLookups(names: string[], delay = 450) {
  const key = names.join(',')
  const [state, setState] = useState<{ key: string; results?: PromiseSettledResult<LookupResult>[] }>({
    key: '',
  })
  useEffect(() => {
    if (!key) return
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      const results = await Promise.allSettled(key.split(',').map((n) => lookupDomain(n, ctrl.signal)))
      if (!ctrl.signal.aborted) setState({ key, results })
    }, delay)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [key, delay])
  const loading = Boolean(key) && state.key !== key
  return { loading, results: state.key === key ? state.results : undefined }
}

function HaveDomain({ state, dispatch }: { state: WizardState; dispatch: Dispatch }) {
  const [query, setQuery] = useState(state.domain)
  const domain = query
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '')
  const valid = looksLikeDomain(domain)
  const { loading, results } = useLookups(valid ? [domain] : [])
  const result = results?.[0]
  const info = result?.status === 'fulfilled' ? result.value : undefined
  const found = info && !info.available ? detectCompanies(info) : undefined

  // Tell the machine as soon as we know (or no longer know) where the domain lives.
  const settingsId = found?.settings.id
  const chosen = state.domain
  useEffect(() => {
    if (settingsId) dispatch({ type: 'chooseDomain', domain, companyId: settingsId })
    else if (chosen && (!loading || domain !== chosen))
      dispatch({ type: 'chooseDomain', domain: '', companyId: '' })
  }, [dispatch, domain, settingsId, chosen, loading])

  return (
    <div className="grid max-w-xl gap-4">
      <Field label="Your domain" hint="Just the name, like priyasbakes.com.">
        {({ id, describedBy }) => (
          <Input
            id={id}
            aria-describedby={describedBy}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="priyasbakes.com"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            leading={<Globe className="size-4" />}
            trailing={
              loading ? <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" /> : null
            }
          />
        )}
      </Field>
      <div aria-live="polite">
        {loading ? <span className="sr-only">Looking up {domain}…</span> : null}
        {result?.status === 'rejected' ? (
          <Notice tone="warning">{(result.reason as Error).message}</Notice>
        ) : info?.available ? (
          <Notice tone="warning">
            We couldn’t find {domain}. Check the spelling. If you don’t own it yet, choose “No, I need one”.
          </Notice>
        ) : found ? (
          <div className="grid gap-1 rounded-lg border border-border bg-surface p-4">
            <p className="flex items-center gap-2 font-medium">
              <CircleCheckBig aria-hidden className="size-4 text-success" /> Found it.
            </p>
            <p className="text-sm text-fg-muted">
              {domain} was bought at {found.registrar?.name ?? info?.registrar ?? 'a domain company'}.
              {found.settings.id !== found.registrar?.id && found.settings.method !== 'manual'
                ? ` Its settings are managed at ${found.settings.name}, so that’s the account we’ll connect.`
                : ''}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function FindDomain({ state, dispatch }: { state: WizardState; dispatch: Dispatch }) {
  const [query, setQuery] = useState(state.domain)
  const [picked, setPicked] = useState<string | undefined>(state.domain || undefined)
  const [boughtAt, setBoughtAt] = useState<keyof typeof BUY_AT>(
    state.companyId === 'porkbun' ? 'porkbun' : 'cloudflare',
  )
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  const names = !q
    ? []
    : q.includes('.')
      ? looksLikeDomain(q)
        ? [q]
        : []
      : /^[a-z0-9-]+$/.test(q)
        ? SUGGESTED_TLDS.map((t) => `${q}.${t}`)
        : []
  const { loading, results } = useLookups(names)
  const confirmed = state.domain && state.domain === picked

  return (
    <div className="grid gap-5">
      <div className="max-w-xl">
        <Field label="Search for a name" hint="Try your business name. We’ll check a few endings.">
          {({ id, describedBy }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="priyasbakes"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              leading={<Search className="size-4" />}
              trailing={
                loading ? <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" /> : null
              }
            />
          )}
        </Field>
      </div>

      <div aria-live="polite" aria-busy={loading}>
        {results ? (
          <ul className="grid max-w-xl divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {results.map((r, i) => {
              const name = names[i] as string
              const price = priceFor(name)
              const available = r.status === 'fulfilled' && r.value.available
              return (
                <li key={name} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{name}</span>
                    <span className="block text-sm text-fg-subtle">
                      {r.status === 'rejected'
                        ? 'Couldn’t check right now'
                        : available
                          ? price
                            ? `Available · about $${price}/year`
                            : 'Available'
                          : 'Taken'}
                    </span>
                  </span>
                  {available ? (
                    <Button
                      size="sm"
                      variant={picked === name ? 'primary' : 'outline'}
                      onClick={() => setPicked(name)}
                      aria-pressed={picked === name}
                    >
                      {picked === name ? 'Chosen' : 'Choose'}
                    </Button>
                  ) : (
                    <Badge>{r.status === 'rejected' ? 'Unknown' : 'Taken'}</Badge>
                  )}
                </li>
              )
            })}
          </ul>
        ) : null}
        {results ? (
          <p className="mt-2 max-w-xl text-xs text-fg-subtle">
            Prices are approximate yearly prices at cost; the registrar shows the exact price before you pay.
          </p>
        ) : null}
      </div>

      {picked ? (
        <div className="grid max-w-xl gap-4 rounded-lg border border-border-strong bg-surface p-5">
          <div>
            <p className="font-medium">Buy {picked} at Cloudflare</p>
            <p className="mt-1 text-sm text-fg-muted">{BUY_AT.cloudflare.why}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={BUY_AT.cloudflare.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setBoughtAt('cloudflare')}
              className={buttonStyles({})}
            >
              Buy it at Cloudflare <ExternalLink aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            <a
              href={BUY_AT.porkbun.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setBoughtAt('porkbun')}
              className="text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline"
            >
              Porkbun instead<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
          <p className="text-sm text-fg-muted">
            You pay there, never here. Come back to this tab when you’re done; we’ll keep your place.
          </p>
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <Button
              variant={confirmed ? 'secondary' : 'outline'}
              onClick={() => dispatch({ type: 'chooseDomain', domain: picked, companyId: boughtAt })}
            >
              {confirmed ? (
                <>
                  <CircleCheckBig aria-hidden /> Bought at {BUY_AT[boughtAt].name}
                </>
              ) : (
                `I’ve bought it at ${BUY_AT[boughtAt].name}`
              )}
            </Button>
            {!confirmed ? (
              <button
                type="button"
                className="text-sm text-fg-subtle underline-offset-4 hover:underline"
                onClick={() => setBoughtAt(boughtAt === 'cloudflare' ? 'porkbun' : 'cloudflare')}
              >
                I used {boughtAt === 'cloudflare' ? 'Porkbun' : 'Cloudflare'}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Notice({ tone, children }: { tone: 'warning'; children: ReactNode }) {
  return (
    <p className={cn('flex gap-2 rounded-md p-3 text-sm', tone === 'warning' && 'bg-warning/10 text-fg')}>
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
      <span>{children}</span>
    </p>
  )
}
