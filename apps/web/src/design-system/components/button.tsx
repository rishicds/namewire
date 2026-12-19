import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline'
export type ButtonSize = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium select-none transition-[background-color,color,border-color,scale,translate] duration-(--duration-fast) ease-(--ease-out) disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:size-[1.1em] [&_svg]:shrink-0'

/** The Orbit pair: a solid white button and a hairline ghost. Both invert on paper. */
const variants: Record<ButtonVariant, string> = {
  // `magnetic`: the site cursor (features/site/cursor.tsx) leans primary buttons toward the pointer.
  primary: 'magnetic bg-solid text-ink-dark hover:bg-solid-hover',
  outline: 'border border-hairline text-fg hover:bg-glass-hover',
  secondary: 'border border-glass-line bg-glass text-fg hover:bg-glass-hover',
  ghost: 'text-fg-muted hover:bg-glass-hover hover:text-fg',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-5 text-base',
}

/** Class recipe for anything that should look like a button (links included). */
export function buttonStyles({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
} = {}) {
  return cn(base, variants[variant], sizes[size], className)
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Shows a spinner and blocks clicks; the label stays for screen readers. */
  loading?: boolean
}

export function Button({
  variant,
  size,
  loading,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden
          className="size-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-[spin_0.7s_linear_infinite]"
        />
      ) : null}
      {children}
    </button>
  )
}
