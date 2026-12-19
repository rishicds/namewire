import type { ReactNode } from 'react'
import { cn } from '@/design-system'

/** Shared section frame: eyebrow, headline (with an optional serif-italic word) and lede. */
export function Section({
  id,
  eyebrow,
  title,
  lede,
  children,
  className,
}: {
  id?: string
  eyebrow: string
  title: ReactNode
  lede?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={cn('mx-auto max-w-6xl px-5 py-24 sm:py-32', className)}
    >
      <div className="reveal max-w-2xl">
        <p className="font-mono text-xs tracking-[0.18em] text-accent uppercase">{eyebrow}</p>
        <h2 id={id ? `${id}-title` : undefined} className="mt-4 text-display-sm font-semibold">
          {title}
        </h2>
        {lede ? <p className="mt-4 text-lg text-fg-muted">{lede}</p> : null}
      </div>
      <div className="mt-14">{children}</div>
    </section>
  )
}

/** The one editorial word in a headline. */
export function Em({ children }: { children: ReactNode }) {
  return <em className="pr-1 font-serif font-normal tracking-normal italic">{children}</em>
}
