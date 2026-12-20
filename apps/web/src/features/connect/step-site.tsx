'use client'

import { explainRecord, relativeName } from '@rishicds/namewire-core'
import { CircleCheckBig, ClipboardPaste, Globe, Info, Server, Zap } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { Card, cn, Field, Input, Textarea } from '@/design-system'
import { logoFor } from '@/features/site/brand-logos'
import { PLATFORMS, type Platform, platformById } from './catalog'
import { Details, RawLines } from './details'
import { type Action, desiredRecords, isIp, PLACEHOLDER_ZONE, type WizardState } from './machine'
import { KeyForm } from './step-account'

export function StepSite({ state, dispatch }: { state: WizardState; dispatch: (a: Action) => void }) {
  const platform = platformById(state.platformId)
  const panel = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const picked = useRef(state.platformId)
  // Picking a tile reveals its panel below the grid: bring it into view so the click visibly does something.
  useEffect(() => {
    if (!state.platformId || state.platformId === picked.current) return
    picked.current = state.platformId
    panel.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [state.platformId, reduced])
  return (
    <div className="grid gap-8">
      <fieldset>
        <legend className="sr-only">Where is your site?</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {PLATFORMS.map((p) => (
            <PlatformTile
              key={p.id}
              platform={p}
              selected={p.id === state.platformId}
              onSelect={() => dispatch({ type: 'pickPlatform', id: p.id })}
            />
          ))}
        </div>
      </fieldset>

      {platform ? (
        <motion.div
          key={platform.id}
          ref={panel}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="scroll-mt-28 scroll-mb-28"
        >
          {platform.kind === 'builder' ? (
            <PasteMode platform={platform} state={state} dispatch={dispatch} />
          ) : null}
          {platform.kind === 'server' ? <ServerMode state={state} dispatch={dispatch} /> : null}
          {platform.kind === 'api' ? (
            <LinkPlatform platform={platform} state={state} dispatch={dispatch} />
          ) : null}
        </motion.div>
      ) : null}
    </div>
  )
}

/** One-click platforms: link the account once, then name the project the domain should open. */
function LinkPlatform({
  platform,
  state,
  dispatch,
}: {
  platform: Platform
  state: WizardState
  dispatch: (a: Action) => void
}) {
  return (
    <Card variant="hairline" className="grid max-w-xl gap-6 p-6">
      <div className="flex items-start gap-3">
        <Zap aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
        <p>
          <strong className="font-medium">Link {platform.name} once.</strong>{' '}
          <span className="text-fg-muted">
            Then we add your domain to your project and ask {platform.name} for the right settings. Nothing to
            copy.
          </span>
        </p>
      </div>
      {state.targetLinked ? (
        <p className="flex items-center gap-2 text-sm">
          <CircleCheckBig aria-hidden className="size-4 text-success" /> {platform.name} is linked.
        </p>
      ) : (
        <KeyForm pluginId={platform.id} onLinked={() => dispatch({ type: 'targetLinked' })} />
      )}
      <Field
        label={`Your project’s name on ${platform.name}`}
        hint="Exactly as it appears in its dashboard, for example my-shop."
      >
        {({ id, describedBy }) => (
          <Input
            id={id}
            aria-describedby={describedBy}
            value={state.project}
            onChange={(e) => dispatch({ type: 'project', name: e.target.value })}
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
          />
        )}
      </Field>
    </Card>
  )
}

function PlatformTile({
  platform,
  selected,
  onSelect,
}: {
  platform: Platform
  selected: boolean
  onSelect: () => void
}) {
  return (
    <label
      className={cn(
        'group relative flex cursor-pointer flex-col gap-3 rounded-lg border p-4 transition-[border-color,background-color] duration-(--duration-fast)',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
        selected ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong',
      )}
    >
      <input type="radio" name="platform" className="sr-only" checked={selected} onChange={onSelect} />
      <span
        aria-hidden
        className={cn(
          'flex size-10 items-center justify-center rounded-lg border transition-colors duration-(--duration-fast)',
          selected
            ? 'border-transparent bg-accent text-accent-fg'
            : 'border-border bg-surface-2 text-fg group-hover:border-border-strong',
        )}
      >
        <PlatformMark platform={platform} />
      </span>
      <span>
        <span className="block text-sm font-medium">{platform.name}</span>
        <span className="block text-xs text-fg-subtle">{platform.blurb}</span>
      </span>
      {selected ? <CircleCheckBig aria-hidden className="absolute top-3 right-3 size-4 text-accent" /> : null}
    </label>
  )
}

/** The platform's own mark; a server or "somewhere else" gets a plain icon. */
function PlatformMark({ platform }: { platform: Platform }) {
  if (platform.kind === 'server') return <Server className="size-5" />
  const logo = logoFor(platform.name)
  if (!logo) return <Globe className="size-5" />
  return (
    <svg viewBox={logo.viewBox} className="size-5 fill-current" aria-hidden="true">
      <path d={logo.path} fillRule={logo.evenOdd ? 'evenodd' : undefined} />
    </svg>
  )
}

function PasteMode({
  platform,
  state,
  dispatch,
}: {
  platform: Platform
  state: WizardState
  dispatch: (a: Action) => void
}) {
  const records = desiredRecords(state)
  const zone = state.domain || PLACEHOLDER_ZONE
  const pasted = state.pasted.trim().length > 0
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-4">
        <h3 className="flex items-center gap-2 font-medium">
          <ClipboardPaste aria-hidden className="size-4 text-accent" /> Get the settings from {platform.name}
        </h3>
        <ol className="grid gap-3">
          {platform.guide?.map((line, i) => (
            <li key={line} className="flex gap-3 text-sm text-fg-muted">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border-strong font-mono text-xs text-fg">
                {i + 1}
              </span>
              <span className="pt-0.5">{line}</span>
            </li>
          ))}
        </ol>
        {platform.note ? (
          <p className="flex gap-2 rounded-md bg-bg-subtle p-3 text-sm text-fg-muted">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" /> {platform.note}
          </p>
        ) : null}
      </div>

      <div className="grid content-start gap-3">
        <Field
          label={`Paste what ${platform.name} shows you`}
          hint="Any format works: a table, a list, or lines of text."
        >
          {({ id, describedBy }) => (
            <Textarea
              id={id}
              aria-describedby={describedBy}
              value={state.pasted}
              onChange={(e) => dispatch({ type: 'paste', text: e.target.value })}
              placeholder="Paste everything here, exactly as it appears."
              spellCheck={false}
              autoComplete="off"
              rows={7}
            />
          )}
        </Field>
        <div aria-live="polite" className="grid gap-2">
          {records.length > 0 ? (
            <>
              <p className="text-sm font-medium">
                We found {records.length === 1 ? '1 setting' : `${records.length} settings`}:
              </p>
              <ul className="grid gap-1.5">
                {records.map((r) => (
                  <li key={`${r.type}${r.name}${r.content}`} className="flex gap-2 text-sm text-fg-muted">
                    <CircleCheckBig aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
                    <span>{explainRecord(r, zone)}</span>
                  </li>
                ))}
              </ul>
              <Details>
                <RawLines
                  lines={records.map(
                    (r) => `${r.type.padEnd(5)} ${relativeName(r.name, zone).padEnd(14)} ${r.content}`,
                  )}
                />
              </Details>
            </>
          ) : pasted ? (
            <p className="text-sm text-warning">
              We couldn’t read that yet. Copy the whole block {platform.name} shows, including the labels.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function ServerMode({ state, dispatch }: { state: WizardState; dispatch: (a: Action) => void }) {
  const invalid = state.serverIp.length > 0 && !isIp(state.serverIp)
  return (
    <div className="max-w-md">
      <Field
        label="Your server’s address"
        hint="The numbers your hosting company gave you, like 203.0.113.7."
        error={invalid ? 'That doesn’t look like a server address yet.' : undefined}
      >
        {({ id, describedBy, invalid: bad }) => (
          <Input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={bad || undefined}
            value={state.serverIp}
            onChange={(e) => dispatch({ type: 'serverIp', ip: e.target.value })}
            placeholder="203.0.113.7"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
          />
        )}
      </Field>
    </div>
  )
}
