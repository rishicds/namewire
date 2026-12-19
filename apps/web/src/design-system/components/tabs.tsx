'use client'

import { motion } from 'motion/react'
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react'
import { cn } from '../cn'

export interface TabItem {
  id: string
  label: ReactNode
  content: ReactNode
}

export interface TabsProps {
  items: TabItem[]
  /** Accessible name of the tab list. */
  label: string
  defaultId?: string
  className?: string
}

/** WAI-ARIA tabs: arrow keys / Home / End move focus and select; the indicator glides. */
export function Tabs({ items, label, defaultId, className }: TabsProps) {
  const [active, setActive] = useState(defaultId ?? items[0]?.id)
  const uid = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(e: KeyboardEvent, index: number) {
    const last = items.length - 1
    const next =
      e.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : e.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : -1
    if (next < 0) return
    e.preventDefault()
    setActive(items[next]?.id)
    refs.current[next]?.focus()
  }

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={label}
        className="inline-flex gap-1 rounded-lg border border-border bg-bg-subtle p-1"
      >
        {items.map((item, i) => {
          const selected = item.id === active
          return (
            <button
              key={item.id}
              ref={(el) => {
                refs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`${uid}-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`${uid}-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(item.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                'relative inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors',
                selected ? 'text-fg' : 'text-fg-subtle hover:text-fg-muted',
              )}
            >
              {selected ? (
                <motion.span
                  layoutId={`${uid}-indicator`}
                  className="absolute inset-0 rounded-md border border-border bg-surface shadow-sm"
                  transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }}
                />
              ) : null}
              <span className="relative flex items-center gap-2">{item.label}</span>
            </button>
          )
        })}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${uid}-panel-${item.id}`}
          aria-labelledby={`${uid}-tab-${item.id}`}
          hidden={item.id !== active}
          className="mt-5"
        >
          {item.content}
        </div>
      ))}
    </div>
  )
}
