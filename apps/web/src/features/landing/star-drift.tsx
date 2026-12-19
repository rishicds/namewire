'use client'

import { type CSSProperties, useEffect, useRef } from 'react'

/** A seeded scatter of dots as an SVG tile, used as a mask so the color comes from tokens. */
function tile(size: number, count: number, maxR: number, seed: number) {
  let a = seed
  const rand = () => {
    a = (a * 1664525 + 1013904223) % 4294967296
    return a / 4294967296
  }
  const dots = Array.from(
    { length: count },
    () =>
      `<circle cx='${(rand() * size).toFixed(1)}' cy='${(rand() * size).toFixed(1)}' r='${(0.5 + rand() * maxR).toFixed(2)}'/>`,
  ).join('')
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${dots}</svg>`)}")`
}

/** Two layers: many faint far stars, a few nearer mint ones that move faster. */
const LAYERS = [
  { size: 420, rate: 0.06, mask: tile(420, 26, 0.6, 7), className: 'bg-fg opacity-25' },
  { size: 760, rate: 0.14, mask: tile(760, 9, 0.9, 42), className: 'bg-accent opacity-40' },
]

/**
 * Faint stars behind the landing sections (below the hero, which is opaque), drifting at two
 * speeds as you scroll. Fixed layers moved by transform only; still under reduced motion.
 */
export function StarDrift() {
  const refs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const tick = () => {
      raf = 0
      LAYERS.forEach((l, i) => {
        const y = (scrollY * l.rate) % l.size
        refs.current[i]?.style.setProperty('transform', `translate3d(0, ${(-y).toFixed(1)}px, 0)`)
      })
    }
    const scrolled = () => {
      raf ||= requestAnimationFrame(tick)
    }
    tick()
    addEventListener('scroll', scrolled, { passive: true })
    return () => {
      removeEventListener('scroll', scrolled)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {LAYERS.map((l, i) => (
        <div
          key={l.size}
          ref={(n) => {
            refs.current[i] = n
          }}
          className={`absolute inset-x-0 top-0 will-change-transform ${l.className}`}
          style={
            {
              height: `calc(100% + ${l.size}px)`,
              maskImage: l.mask,
              WebkitMaskImage: l.mask,
              maskSize: `${l.size}px`,
              WebkitMaskSize: `${l.size}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
