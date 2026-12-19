import type { HTMLAttributes } from 'react'
import { cn } from '../cn'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** `default`: surface + hairline. `hairline`: a stronger edge, for the card that matters most. `plain`: a flat well. */
  variant?: 'default' | 'hairline' | 'plain'
}

export function Card({ variant = 'default', className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg',
        variant === 'default' && 'border border-border bg-surface',
        variant === 'hairline' && 'border border-border-strong bg-surface',
        variant === 'plain' && 'bg-bg-subtle',
        className,
      )}
      {...props}
    />
  )
}
