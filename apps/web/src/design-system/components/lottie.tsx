'use client'

import type { AnimationItem } from 'lottie-web'
import { useEffect } from 'react'
import { cn } from '../cn'
import { useInView } from '../use-in-view'

export interface LottieProps {
  /** Parsed Lottie JSON. Colors come from `cl` classes in the JSON (see effects.css), not the file. */
  data: object
  /** `true` loops forever, a number loops that many times. Default: play once. */
  loop?: boolean | number
  /** Frame shown under reduced motion. Default: the last frame (the finished drawing). */
  still?: number
  /** Accessible name. Without one the animation is decorative and hidden from assistive tech. */
  label?: string
  className?: string
}

/**
 * A Lottie animation, played once when it scrolls into view. The light SVG player is loaded
 * lazily, only when the first animation on a page becomes visible.
 */
export function Lottie({ data, loop = false, still, label, className }: LottieProps) {
  const [ref, inView] = useInView<HTMLDivElement>()

  useEffect(() => {
    const el = ref.current
    if (!inView || !el) return
    let anim: AnimationItem | undefined
    let cancelled = false
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    import('lottie-web/build/player/lottie_light').then(({ default: lottie }) => {
      if (cancelled) return
      anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: reduce ? false : loop,
        autoplay: !reduce,
        animationData: data,
      })
      if (reduce) {
        const a = anim
        a.addEventListener('DOMLoaded', () => a.goToAndStop(still ?? a.totalFrames - 1, true))
      }
    })
    return () => {
      cancelled = true
      anim?.destroy()
    }
  }, [inView, data, loop, still, ref])

  return label ? (
    <div ref={ref} role="img" aria-label={label} className={cn('lottie', className)} />
  ) : (
    <div ref={ref} aria-hidden className={cn('lottie', className)} />
  )
}
