import { cn } from '@/design-system'

/** The mark: a dot (your domain) with two arcs reaching out (the propagation ripple). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn('size-6', className)}>
      <rect width="24" height="24" rx="7" fill="var(--accent)" />
      <circle cx="8.5" cy="15.5" r="2.25" fill="var(--accent-fg)" />
      <path
        d="M8.5 10a5.5 5.5 0 0 1 5.5 5.5"
        stroke="var(--accent-fg)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M8.5 5.5a10 10 0 0 1 10 10"
        stroke="var(--accent-fg)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity=".55"
      />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <LogoMark />
      <span>namewire</span>
    </span>
  )
}
