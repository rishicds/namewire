import type { HTMLAttributes } from 'react'
import { cn } from '../cn'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** `hairline` draws the accent gradient border; `plain` is a flat panel. */
  variant?: 'default' | 'hairline' | 'plain'
}

export function Card({ variant = 'default', className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl bg-surface',
        variant === 'default' && 'border border-border shadow-sm',
        variant === 'hairline' && 'hairline shadow-md',
        variant === 'plain' && 'bg-bg-subtle',
        className,
      )}
      {...props}
    />
  )
}
