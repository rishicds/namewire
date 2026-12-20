'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Children, type ReactNode, useRef, useState } from 'react'
import { cn } from '@/design-system'

const GAP = 16 // gap-4, between cards

/**
 * On phones, the cards become a swipeable row: scroll snap, the next card peeking in, and
 * previous/next buttons with a count so it also works from the keyboard. From md up nothing
 * changes: the children render in the grid `className` describes.
 */
export function SwipeRow({
  label,
  className,
  children,
}: {
  /** What the cards are, for the buttons' accessible names ("Previous safety feature"). */
  label: string
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const count = Children.count(children)

  const step = () => ((ref.current?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) + GAP
  const onScroll = () => {
    const el = ref.current
    if (!el || step() <= GAP) return
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2
    setIndex(atEnd ? count - 1 : Math.round(el.scrollLeft / step()))
  }
  const move = (by: number) => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const to = Math.min(Math.max(index + by, 0), count - 1)
    ref.current?.scrollTo({ left: to * step(), behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <div>
      <div
        ref={ref}
        onScroll={onScroll}
        // `relative`: an absolutely positioned child (an sr-only label) must be clipped by the scroll, or
        // the far cards' labels widen the whole page on phones.
        className={cn(
          className,
          'relative max-md:-mx-5 max-md:flex max-md:snap-x max-md:snap-mandatory max-md:scroll-px-5 max-md:overflow-x-auto max-md:px-5 max-md:[scrollbar-width:none] max-md:*:w-[85%] max-md:*:shrink-0 max-md:*:snap-start',
        )}
      >
        {children}
      </div>
      {/* Buttons stay enabled at the ends (aria-disabled) so focus never drops to the page. */}
      {/* Left-aligned: the bottom-right corner belongs to Wire's floating button. */}
      <div className="mt-4 flex items-center gap-2 md:hidden">
        <button
          type="button"
          onClick={() => move(-1)}
          aria-disabled={index === 0}
          aria-label={`Previous ${label}`}
          className="inline-flex size-11 items-center justify-center rounded-full border border-border text-fg-muted transition-colors hover:text-fg aria-disabled:opacity-40"
        >
          <ChevronLeft aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          aria-disabled={index === count - 1}
          aria-label={`Next ${label}`}
          className="inline-flex size-11 items-center justify-center rounded-full border border-border text-fg-muted transition-colors hover:text-fg aria-disabled:opacity-40"
        >
          <ChevronRight aria-hidden className="size-4" />
        </button>
        <span className="ml-2 font-mono text-sm text-fg-subtle tabular-nums">
          {index + 1} / {count}
        </span>
      </div>
    </div>
  )
}
