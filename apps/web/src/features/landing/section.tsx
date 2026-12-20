import type { ReactNode } from 'react'
import { cn } from '@/design-system'

/** Shared section frame: a quiet label, the headline, an optional lede, and an optional aside. */
export function Section({
  id,
  eyebrow,
  title,
  lede,
  aside,
  children,
  className,
}: {
  id?: string
  eyebrow: string
  title: ReactNode
  lede?: ReactNode
  /** Sits to the right of the heading on wide screens (an illustration). */
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={cn('mx-auto max-w-6xl px-5 py-12 sm:py-16', className)}
    >
      <div className="grid items-end gap-8 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="max-w-2xl">
          <p className="text-sm text-fg-subtle">{eyebrow}</p>
          <h2 id={id ? `${id}-title` : undefined} className="mt-3 text-display-sm font-medium">
            {title}
          </h2>
          {lede ? <p className="mt-4 text-lg text-fg-muted">{lede}</p> : null}
        </div>
        {aside}
      </div>
      <div className="mt-12 max-sm:mt-8">{children}</div>
    </section>
  )
}
