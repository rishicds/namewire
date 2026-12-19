import type { HTMLAttributes } from 'react'
import { cn } from '../cn'

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'

/** Quiet text tags: color carries the meaning, the shape stays a hairline. */
const tones: Record<BadgeTone, string> = {
  neutral: 'border-border text-fg-muted',
  accent: 'border-accent-line text-accent',
  success: 'border-accent-line text-success',
  warning: 'border-warning/35 text-warning',
  danger: 'border-danger/35 text-danger',
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  /** Leading status dot. */
  dot?: boolean
}

export function Badge({ tone = 'neutral', dot, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-sm border px-2 font-mono text-xs',
        tones[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span aria-hidden className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  )
}
