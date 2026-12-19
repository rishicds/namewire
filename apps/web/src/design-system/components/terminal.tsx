import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../cn'

export interface TerminalProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode
  /** Slot on the right of the title bar (copy button, pause button…). */
  actions?: ReactNode
}

/** Always-dark window chrome for command-line content. Children render in mono. */
export function Terminal({ title = 'zsh', actions, className, children, ...props }: TerminalProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-white/10 bg-term-bg text-term-fg shadow-lg [color-scheme:dark]',
        className,
      )}
      {...props}
    >
      <div className="flex h-10 items-center gap-2 border-b border-white/5 bg-term-bar px-4">
        <span aria-hidden className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
        </span>
        <span className="flex-1 text-center font-mono text-xs text-term-dim">{title}</span>
        <span className="flex min-w-10 justify-end">{actions}</span>
      </div>
      <div className="p-4 font-mono text-[0.8rem] leading-6 sm:p-5 sm:text-sm">{children}</div>
    </div>
  )
}
