import { Check } from 'lucide-react'
import { cn } from '../cn'

export interface StepItem {
  id: string
  label: string
}

export interface StepsProps {
  items: readonly StepItem[]
  /** Index of the current step. Earlier steps show as done. */
  current: number
  /** Lets users jump back to a finished step. Omit for a read-only rail. */
  onSelect?: (index: number) => void
  orientation?: 'vertical' | 'horizontal'
  className?: string
}

/** Progress rail for multi-step flows. Done steps are buttons when `onSelect` is given. */
export function Steps({ items, current, onSelect, orientation = 'vertical', className }: StepsProps) {
  const vertical = orientation === 'vertical'
  return (
    <ol className={cn('flex', vertical ? 'flex-col gap-1' : 'items-center gap-2', className)}>
      {items.map((item, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo'
        const marker = (
          <span
            className={cn(
              'relative flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs transition-[background-color,border-color,color] duration-(--duration-base)',
              state === 'done' && 'border-accent bg-accent text-accent-fg',
              state === 'current' && 'border-accent bg-accent-soft text-accent',
              state === 'todo' && 'border-border-strong text-fg-subtle',
            )}
          >
            {state === 'done' ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : i + 1}
            {state === 'current' ? (
              <span
                aria-hidden
                className="absolute inset-0 rounded-full border border-accent opacity-60 motion-safe:animate-ping"
              />
            ) : null}
          </span>
        )
        const text = (
          <span
            className={cn(
              'text-sm',
              state === 'todo' ? 'text-fg-subtle' : 'text-fg',
              vertical ? '' : 'max-sm:sr-only',
            )}
          >
            {item.label}
          </span>
        )
        const canJump = onSelect && state === 'done'
        return (
          <li
            key={item.id}
            aria-current={state === 'current' ? 'step' : undefined}
            className={cn('relative flex', vertical ? 'pb-6 last:pb-0' : 'items-center gap-2')}
          >
            {vertical && i < items.length - 1 ? (
              <span aria-hidden className="absolute top-8 bottom-1 left-3.5 w-px bg-border">
                <span
                  className={cn(
                    'block h-full w-full origin-top bg-accent transition-transform duration-(--duration-slow) ease-(--ease-out-expo)',
                    state === 'done' ? 'scale-y-100' : 'scale-y-0',
                  )}
                />
              </span>
            ) : null}
            {canJump ? (
              <button
                type="button"
                onClick={() => onSelect(i)}
                className="flex items-center gap-3 rounded-md text-left hover:underline"
              >
                {marker}
                {text}
                <span className="sr-only">(done, go back)</span>
              </button>
            ) : (
              <span className="flex items-center gap-3">
                {marker}
                {text}
                {state === 'done' ? <span className="sr-only">(done)</span> : null}
              </span>
            )}
            {!vertical && i < items.length - 1 ? (
              <span aria-hidden className={cn('h-px w-6 sm:w-10', i < current ? 'bg-accent' : 'bg-border')} />
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
