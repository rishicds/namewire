'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/design-system'
import { useInView } from '@/design-system/use-in-view'
import s from './satellite.module.css'

/** The ring's half circumference (rx 62, ry 13), so the front half can be drawn over the planet. */
const HALF_RING = '130.7 130.7'

/**
 * namewire's character: a small satellite from the hero's sky that plugs a wire into a planet.
 * The wire draws once the drawing is in view. `connected` (default true) lights the planet's port
 * and the antenna when the wire arrives; the wizard holds it off until the site is live.
 */
export function Satellite({ connected = true, className }: { connected?: boolean; className?: string }) {
  const [ref, inView] = useInView<SVGSVGElement>()
  const [arrived, setArrived] = useState(false)

  useEffect(() => {
    if (inView && matchMedia('(prefers-reduced-motion: reduce)').matches) setArrived(true)
  }, [inView])

  const on = arrived && connected
  return (
    <svg
      ref={ref}
      viewBox="0 0 280 180"
      aria-hidden
      data-run={inView || undefined}
      data-on={on || undefined}
      className={cn(s.root, className)}
    >
      {/* Planet: back of the ring, the planet, a cut, then the front of the ring. */}
      <ellipse cx="216" cy="108" rx="62" ry="13" transform="rotate(-18 216 108)" className={s.line} />
      <circle cx="216" cy="108" r="40" className={s.body} />
      <circle cx="204" cy="94" r="6" className={s.crater} />
      <circle cx="230" cy="124" r="4" className={s.crater} />
      <circle cx="226" cy="88" r="3" className={s.crater} />
      <ellipse
        cx="216"
        cy="108"
        rx="62"
        ry="13"
        transform="rotate(-18 216 108)"
        strokeDasharray={HALF_RING}
        className={s.cut}
      />
      <ellipse
        cx="216"
        cy="108"
        rx="62"
        ry="13"
        transform="rotate(-18 216 108)"
        strokeDasharray={HALF_RING}
        className={s.line}
      />
      <circle cx="177" cy="119" r="4.5" className={s.light} />

      {/* The wire, from the satellite to the planet's port. */}
      <path
        d="M83 84 C 84 142, 140 152, 172 122"
        pathLength={1}
        className={s.wire}
        onAnimationEnd={() => setArrived(true)}
      />

      {/* Satellite: panels, arms, body, antenna, eyes. */}
      <g transform="rotate(-10 79 62)">
        <rect x="20" y="52" width="36" height="18" rx="2" className={s.panel} />
        <path d="M32 52v18M44 52v18M20 61h36" className={s.panelGrid} />
        <rect x="102" y="52" width="36" height="18" rx="2" className={s.panel} />
        <path d="M114 52v18M126 52v18M102 61h36" className={s.panelGrid} />
        <path d="M56 61h8M94 61h8M79 44V33" className={s.line} />
        <rect x="64" y="44" width="30" height="40" rx="9" className={s.body} />
        <circle cx="79" cy="29" r="4" className={s.light} />
        <g className={s.eyes}>
          <circle cx="73.5" cy="61" r="2.6" className={s.ink} />
          <circle cx="84.5" cy="61" r="2.6" className={s.ink} />
        </g>
      </g>
    </svg>
  )
}
