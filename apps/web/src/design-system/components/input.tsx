'use client'

import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'
import { cn } from '../cn'

const field =
  'w-full rounded-md border border-border-strong bg-surface text-fg placeholder:text-fg-subtle shadow-xs transition-[border-color,box-shadow] duration-(--duration-fast) focus-visible:border-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/20 disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-danger/20'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Icon or text inside the left edge. */
  leading?: ReactNode
  /** Icon, spinner or status inside the right edge. */
  trailing?: ReactNode
}

export function Input({ className, leading, trailing, ...props }: InputProps) {
  return (
    <div className="relative flex items-center">
      {leading ? (
        <span className="pointer-events-none absolute left-3 flex text-fg-subtle">{leading}</span>
      ) : null}
      <input
        className={cn(
          field,
          'h-11 px-3.5 text-base',
          leading ? 'pl-10' : null,
          trailing ? 'pr-10' : null,
          className,
        )}
        {...props}
      />
      {trailing ? <span className="absolute right-3 flex text-fg-subtle">{trailing}</span> : null}
    </div>
  )
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(field, 'min-h-32 resize-y px-3.5 py-3 font-mono text-sm leading-relaxed', className)}
      {...props}
    />
  )
}

export interface FieldProps {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode
}

/** Label + control + hint/error, wired with ids so screen readers read them together. */
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId()
  const describedBy = error || hint ? `${id}-desc` : undefined
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error || hint ? (
        <p id={describedBy} className={cn('text-sm', error ? 'text-danger' : 'text-fg-subtle')}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  )
}
