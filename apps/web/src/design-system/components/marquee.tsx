'use client'

import { Pause, Play } from 'lucide-react'
import { type CSSProperties, type ReactNode, useState } from 'react'
import { cn } from '../cn'

export interface MarqueeProps {
  children: ReactNode
  /** Seconds per loop. */
  duration?: number
  className?: string
  /** Accessible label for the pause control. */
  label?: string
}

/**
 * Infinite horizontal scroller. Content is rendered twice (the copy is aria-hidden).
 * Pauses on hover/focus, has a visible pause button (WCAG 2.2.2), and stays still
 * under reduced motion.
 */
export function Marquee({ children, duration = 40, className, label = 'scrolling list' }: MarqueeProps) {
  const [paused, setPaused] = useState(false)
  const track =
    'flex shrink-0 items-center gap-(--marquee-gap) pr-0 motion-safe:animate-[marquee_var(--marquee-duration)_linear_infinite] group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]'
  return (
    <div
      className={cn('group relative flex items-center', className)}
      style={{ '--marquee-gap': '3rem', '--marquee-duration': `${duration}s` } as CSSProperties}
    >
      <div className="flex overflow-hidden mask-fade-x">
        <div className={cn('flex gap-(--marquee-gap)', paused && '*:[animation-play-state:paused]!')}>
          <div className={track}>{children}</div>
          <div className={track} aria-hidden>
            {children}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        className="ml-3 inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-fg-subtle hover:text-fg motion-reduce:hidden"
      >
        <span className="sr-only">{paused ? `Play ${label}` : `Pause ${label}`}</span>
        {paused ? <Play aria-hidden className="size-3" /> : <Pause aria-hidden className="size-3" />}
      </button>
    </div>
  )
}
