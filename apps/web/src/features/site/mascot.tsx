'use client'

import { type CSSProperties, type RefObject, useEffect, useRef, useState } from 'react'
import { cn } from '@/design-system'
import { useInView } from '@/design-system/use-in-view'
import s from './mascot.module.css'

/**
 * What the satellite is doing. `idle` floats and blinks; the rest add a prop or a move:
 * `wave` says hello, `type` sits at a tiny terminal, `shield` holds the safety shield, `star` holds
 * up a star, `celebrate` jumps with confetti (a site went live), `lost` dangles an unplugged wire.
 */
export type MascotPose = 'idle' | 'wave' | 'type' | 'shield' | 'star' | 'celebrate' | 'lost'

/** What it says when poked, by pose. Outcome words only. */
const LINES: Record<MascotPose, string[]> = {
  idle: [
    'Plan first. Then yes.',
    'Nothing moves until you say so.',
    'Beep. Everything points the right way.',
    'Boop. That tickles.',
  ],
  wave: ['Hi! I connect names to sites.', 'Pick a site, pick a name. I do the wiring.'],
  type: [
    'Same plan in the terminal. Same yes.',
    'Dry run first. Always.',
    'Typing with solar panels is hard.',
  ],
  shield: [
    'I only change what I set up.',
    'Your email keeps working. Promise.',
    'Snapshot saved. Undo is one step away.',
  ],
  star: ['A star helps other people find me.', 'Free, open, and a little bit shiny.'],
  celebrate: ['It’s live!', 'Wired up. Nice one.', 'All lights green.'],
  lost: ['This name isn’t wired to anything.', 'I checked twice. Nothing here.', 'Maybe the link is old?'],
}

/** Half the planet ring's circumference (rx 62, ry 13), so its front half draws over the planet. */
const HALF_RING = '130.7 130.7'

/** Confetti for `celebrate`: where each piece flies, in figure units. */
const CONFETTI = [
  [53, 13],
  [28, 29],
  [1, 45],
  [-27, 30],
  [-53, 14],
  [-44, -11],
  [-34, -36],
  [-1, -37],
  [32, -37],
  [44, -12],
] as const

/** Keeps the eyes on the cursor: writes --lx/--ly (−1…1) on the drawing, once per frame at most. */
function useLook(ref: RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || !matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return
    let raf = 0
    let px = 0
    let py = 0
    const tick = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      const dx = px - (r.left + r.width / 2)
      const dy = py - (r.top + r.height * 0.4)
      const k = Math.min(1, Math.hypot(dx, dy) / 180) / (Math.hypot(dx, dy) || 1)
      el.style.setProperty('--lx', (dx * k).toFixed(3))
      el.style.setProperty('--ly', (dy * k).toFixed(3))
    }
    const move = (e: PointerEvent) => {
      px = e.clientX
      py = e.clientY
      raf ||= requestAnimationFrame(tick)
    }
    addEventListener('pointermove', move, { passive: true })
    return () => {
      removeEventListener('pointermove', move)
      cancelAnimationFrame(raf)
    }
  }, [ref])
}

/** The character itself, drawn around its body's centre. Shared by the standalone and scene views. */
function Figure({ pose }: { pose: MascotPose }) {
  return (
    <g className={s.bob}>
      {pose === 'lost' ? (
        <g>
          <path d="M3 18 C 4 34, 20 40, 30 30" className={s.cord} />
          <path d="M27 27l7 7M30 24l4.5 4.5" className={s.line} />
          <rect
            x="28"
            y="27"
            width="8"
            height="6"
            rx="1.5"
            transform="rotate(-45 32 30)"
            className={s.body}
          />
        </g>
      ) : null}
      <g className={cn(s.wing, s.wingL)}>
        <path d="M-23 -3h8" className={s.line} />
        <rect x="-59" y="-12" width="36" height="18" rx="2" className={s.panel} />
        <path d="M-47 -12v18M-35 -12v18M-59 -3h36" className={s.panelGrid} />
      </g>
      <g className={cn(s.wing, s.wingR)}>
        <path d="M15 -3h8" className={s.line} />
        <rect x="23" y="-12" width="36" height="18" rx="2" className={s.panel} />
        <path d="M35 -12v18M47 -12v18M23 -3h36" className={s.panelGrid} />
        {pose === 'star' ? (
          <path
            d="M66 -10.2L67.8 -5.5L72.8 -5.2L68.9 -2L70.2 2.8L66 0.1L61.8 2.8L63.1 -2L59.2 -5.2L64.2 -5.5Z"
            className={s.star}
          />
        ) : null}
      </g>
      <path d="M0 -20v-11" className={s.line} />
      <circle cy="-35" r="4" className={s.light} />
      <rect x="-15" y="-20" width="30" height="40" rx="9" className={s.body} />
      <circle cx="-9.5" cy="4" r="2" className={s.cheek} />
      <circle cx="9.5" cy="4" r="2" className={s.cheek} />
      <g className={s.look}>
        <g className={s.glance}>
          <g className={s.eyes}>
            <circle cx="-5.5" cy="-3" r="2.6" />
            <circle cx="5.5" cy="-3" r="2.6" />
          </g>
          <path d="M-8 -2q2.5-3.6 5 0M3 -2q2.5-3.6 5 0" className={s.happyEyes} />
        </g>
      </g>
      <path d="M-3 4.5q3 2.8 6 0" className={s.smile} />
      <path d="M-3.5 4h7a3.5 3.5 0 0 1-7 0z" className={s.grin} />
      <circle cy="5.6" r="1.7" className={s.oh} />

      {pose === 'shield' ? (
        <g className={s.prop}>
          <path d="M14 0l10 3.5v7c0 6-4.5 9.5-10 12-5.5-2.5-10-6-10-12v-7z" className={s.shield} />
          <path d="M9.6 10.6l3 3 5.6-5.6" className={s.check} />
        </g>
      ) : null}
      {pose === 'type' ? (
        <g className={s.prop}>
          <rect x="-14" y="5" width="28" height="16" rx="2" className={s.screen} />
          <path d="M-10 10.5h3M-5 10.5h8M-10 15.5h5" className={s.screenText} />
          <path d="M-2 15.5h3" className={s.caret} />
          <path d="M-19 21h38l-3 4h-32z" className={s.body} />
        </g>
      ) : null}
      {pose === 'celebrate' ? (
        <g>
          {CONFETTI.map(([x, y], i) => (
            <rect
              key={`${x},${y}`}
              x="-1.6"
              y="-1.6"
              width="3.2"
              height={i % 3 ? 3.2 : 6}
              rx="1"
              className={cn(s.confetti, i % 2 ? s.mint : s.violet)}
              style={
                { '--dx': `${x}px`, '--dy': `${y}px`, animationDelay: `${(i % 4) * 40}ms` } as CSSProperties
              }
            />
          ))}
        </g>
      ) : null}
    </g>
  )
}

export interface MascotProps {
  pose?: MascotPose
  /** Draw the full scene: the satellite plugging its wire into the ringed planet. */
  scene?: boolean
  /** Scene only: light the planet's port once the wire arrives (the wizard holds this until live). */
  connected?: boolean
  /** Something to say now. Pass a new object each time; the same text twice needs a new object. */
  say?: { text: string }
  /** Marks this as the mascot "on stage", so the landing companion steps aside while it's visible. */
  stage?: boolean
  className?: string
  /** Extra classes for the speech bubble (e.g. to align it at the screen edge). */
  bubbleClassName?: string
}

/**
 * namewire's mascot: a small satellite with solar-panel arms. It blinks, bobs, glances around,
 * follows the cursor with its eyes, and answers a poke with a wiggle and a short line.
 * Under reduced motion it holds still (faces and words still change).
 */
export function Mascot({
  pose = 'idle',
  scene = false,
  connected = true,
  say,
  stage = true,
  className,
  bubbleClassName,
}: MascotProps) {
  const [ref, inView] = useInView<SVGSVGElement>()
  const [arrived, setArrived] = useState(!scene)
  const [poke, setPoke] = useState({ n: 0, line: '' })
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useLook(ref)

  useEffect(() => {
    if (scene && inView && matchMedia('(prefers-reduced-motion: reduce)').matches) setArrived(true)
  }, [scene, inView])

  const speak = (line: string, bump: boolean) => {
    setPoke((p) => ({ n: bump ? p.n + 1 : p.n, line }))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setPoke((p) => ({ ...p, line: '' })), 2800)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `say` object is the trigger; speak only sets state
  useEffect(() => {
    if (say) speak(say.text, false)
  }, [say])

  const mood = poke.line || pose === 'celebrate' ? 'happy' : pose === 'lost' ? 'oh' : 'calm'
  const lines = LINES[pose]
  const figure = (
    // Remounting on each poke restarts the wiggle.
    <g key={poke.n} className={poke.n ? s.wiggle : undefined}>
      <Figure pose={pose} />
    </g>
  )

  return (
    <div
      className={cn(s.wrap, className)}
      data-mascot-stage={stage || undefined}
      data-scene={scene || undefined}
    >
      <button
        type="button"
        className={s.hit}
        data-cursor="arrow"
        aria-label="Poke the namewire satellite"
        onClick={() => speak(lines[poke.n % lines.length] ?? '', true)}
      >
        <svg
          ref={ref}
          viewBox={scene ? '0 0 280 180' : '-66 -50 132 90'}
          aria-hidden
          className={s.root}
          data-pose={pose}
          data-mood={mood}
          data-run={inView || undefined}
          data-on={(arrived && connected) || undefined}
        >
          {scene ? (
            <>
              <ellipse cx="216" cy="108" rx="62" ry="13" transform="rotate(-18 216 108)" className={s.line} />
              <circle cx="216" cy="108" r="40" className={s.body} />
              <circle cx="204" cy="94" r="6" className={s.crater} />
              <circle cx="230" cy="124" r="4" className={s.crater} />
              <circle cx="226" cy="88" r="3" className={s.crater} />
              {[s.cut, s.line].map((c) => (
                <ellipse
                  key={c}
                  cx="216"
                  cy="108"
                  rx="62"
                  ry="13"
                  transform="rotate(-18 216 108)"
                  strokeDasharray={HALF_RING}
                  className={c}
                />
              ))}
              <circle cx="177" cy="119" r="4.5" className={s.light} />
              {/* The wire starts inside the body, so it stays attached while the satellite bobs. */}
              <path
                d="M82 76 C 84 142, 140 152, 172 122"
                pathLength={1}
                className={s.wire}
                onAnimationEnd={() => setArrived(true)}
              />
              <g transform="translate(79 64) rotate(-10)">{figure}</g>
            </>
          ) : (
            figure
          )}
        </svg>
      </button>
      <p
        className={cn(s.bubble, bubbleClassName)}
        data-show={poke.line ? true : undefined}
        aria-live="polite"
      >
        {poke.line}
      </p>
    </div>
  )
}
