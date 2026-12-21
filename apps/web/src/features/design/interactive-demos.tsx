'use client'

import { Globe, Search } from 'lucide-react'
import { useState } from 'react'
import { Button, Field, Input, Steps, Textarea } from '@/design-system'

/** Demos that need client-side props (render-prop Field, click handlers). */
export function FieldDemos() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Field label="Default" hint="Helper text sits under the control.">
        {({ id, describedBy }) => (
          <Input id={id} aria-describedby={describedBy} placeholder="rishipaul.com" />
        )}
      </Field>
      <Field label="With icons">
        {({ id }) => (
          <Input
            id={id}
            placeholder="Search names"
            leading={<Search className="size-4" />}
            trailing={<Globe className="size-4" />}
          />
        )}
      </Field>
      <Field label="Invalid" error="That doesn’t look like a server address yet.">
        {({ id, describedBy, invalid }) => (
          <Input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid}
            defaultValue="999.1.1"
            className="font-mono"
          />
        )}
      </Field>
      <Field label="Disabled">{({ id }) => <Input id={id} disabled placeholder="Not now" />}</Field>
      <div className="md:col-span-2">
        <Field label="Textarea" hint="Mono, for pasted settings and keys.">
          {({ id, describedBy }) => (
            <Textarea
              id={id}
              aria-describedby={describedBy}
              placeholder="Paste everything here, exactly as it appears."
            />
          )}
        </Field>
      </div>
    </div>
  )
}

const ITEMS = [
  { id: 'a', label: 'Your site' },
  { id: 'b', label: 'Your domain' },
  { id: 'c', label: 'Connect' },
  { id: 'd', label: 'Review' },
  { id: 'e', label: 'Go live' },
]

export function StepsDemo() {
  const [current, setCurrent] = useState(2)
  return (
    <div className="grid gap-8 md:grid-cols-[220px_minmax(0,1fr)]">
      <Steps items={ITEMS} current={current} onSelect={setCurrent} />
      <div className="grid content-start gap-6">
        {/* Five labelled steps don't fit a tablet column: they scroll inside their own box. */}
        <div className="overflow-x-auto pb-1">
          <Steps items={ITEMS} current={current} orientation="horizontal" className="w-max" />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setCurrent((c) => Math.max(0, c - 1))}>
            Back
          </Button>
          <Button size="sm" onClick={() => setCurrent((c) => Math.min(ITEMS.length, c + 1))}>
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}

export function LoadingButtonDemo() {
  const [loading, setLoading] = useState(false)
  return (
    <Button
      loading={loading}
      onClick={() => {
        setLoading(true)
        setTimeout(() => setLoading(false), 1500)
      }}
    >
      Click to load
    </Button>
  )
}
