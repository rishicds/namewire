'use client'

import type { HTMLAttributes, PointerEvent } from 'react'
import { cn } from '../cn'

/**
 * Card with a soft radial glow that follows the pointer. The position is written to CSS
 * variables on the element (no React state, no re-render per move).
 */
export function SpotlightCard({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`)
  }
  return (
    <div
      onPointerMove={onPointerMove}
      className={cn(
        'group/spot relative isolate overflow-hidden rounded-xl border border-border bg-surface',
        'before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:opacity-0 before:transition-opacity before:duration-(--duration-slow)',
        'before:bg-[radial-gradient(420px_circle_at_var(--x,50%)_var(--y,0%),var(--glow),transparent_60%)] hover:before:opacity-100',
        'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:p-px after:opacity-0 after:transition-opacity after:duration-(--duration-slow) hover:after:opacity-100',
        'after:bg-[radial-gradient(260px_circle_at_var(--x,50%)_var(--y,0%),var(--accent),transparent_70%)] after:[mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
