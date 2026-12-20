'use client'

import { useEffect, useRef, useState } from 'react'
import s from './cursor.module.css'

/** Where the native cursor stays (I-beam for typing and selecting code). */
const TEXTY =
  'input:not([type="button"],[type="submit"],[type="reset"],[type="checkbox"],[type="radio"],[type="range"],[type="color"],[type="file"]), textarea, [contenteditable="true"], pre, code'
const CLICKY =
  'a[href], button:not(:disabled), [role="button"], label[for], summary, select, [data-cursor="arrow"]'
/** Candidates for the morph; links only count when they look like buttons (see `buttonLike`). */
const MORPHY = 'button:not(:disabled), [role="button"], summary, select, a[href]'
const PAD = 4
const DOT = 12
const TRAIL = 8

/** A link morphs only if it is drawn as a box: a fill or a border. Text links keep the arrow. */
function buttonLike(el: Element) {
  if (el.closest('[data-cursor="arrow"]')) return false
  if (el.tagName !== 'A') return true
  const cs = getComputedStyle(el)
  return cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || Number.parseFloat(cs.borderTopWidth) > 0
}

/**
 * The site cursor: an arrow whose tip is the hotspot. It trails the pointer by a hair, tilts with
 * the motion, squishes on press and sheds a few faint stars. Over buttons it morphs into an
 * outline that wraps the button (its own corner radius) and follows it; on other clickable things
 * (text links, badges) it becomes a mint pointing hand that taps; on copy buttons ([data-cursor="copy"]) it says "copy". Primary buttons (`.magnetic`) lean
 * toward it.
 *
 * Only for fine pointers without reduced motion; everywhere else the native cursor is untouched.
 * Over text fields and code it hides itself and the native I-beam comes back (effects.css).
 * Every frame writes transforms only; the outline's size is set once per button.
 */
/** The pointing hand for links: the tip of the index finger is the hotspot. */
export function HandMark() {
  return (
    <svg className={s.hand} width="20" height="24" viewBox="0 0 20 24" aria-hidden>
      <path d="M6 3.2a1.5 1.5 0 0 1 3 0v7.3a1.5 1.5 0 0 1 3 0v.6a1.5 1.5 0 0 1 3 0v.7a1.5 1.5 0 0 1 3 0V16c0 3.3-2.4 6-5.6 6H11c-1.7 0-3-.7-4.1-2L3 15.6c-.8-.9-.6-2.1.4-2.6.8-.4 1.7-.2 2.3.4l.3.4z" />
    </svg>
  )
}

export function Cursor() {
  const [on, setOn] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const arrow = useRef<HTMLDivElement>(null)
  const rect = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const stars = useRef<HTMLSpanElement[]>([])

  useEffect(() => {
    const query = matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)')
    const update = () => setOn(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const el = root.current
    const box = rect.current
    if (!on || !el || !box) return
    const html = document.documentElement

    let x = -100
    let y = -100
    let ax = x
    let ay = y
    let tilt = 0
    let raf = 0
    let over: Element | null = null
    let target: HTMLElement | null = null
    // The outline: current box, and the size its element was laid out at (scale is relative to it).
    const cur = { x, y, w: DOT, h: DOT }
    let size = { w: DOT, h: DOT }
    let magnet: { el: HTMLElement; cx: number; cy: number } | null = null
    let travelled = 0
    let next = 0

    const tick = () => {
      raf = 0
      const vx = x - ax
      ax += vx * 0.5
      ay += (y - ay) * 0.5
      tilt += (Math.max(-14, Math.min(14, vx * 0.8)) - tilt) * 0.2
      arrow.current?.style.setProperty(
        'transform',
        `translate3d(${ax}px, ${ay}px, 0) rotate(${tilt.toFixed(2)}deg)`,
      )
      label.current?.style.setProperty('transform', `translate3d(${ax + 16}px, ${ay + 20}px, 0)`)

      let goal = { x: ax - DOT / 2, y: ay - DOT / 2, w: DOT, h: DOT }
      if (target?.isConnected) {
        const r = target.getBoundingClientRect()
        goal = { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 }
      }
      const k = 0.3
      cur.x += (goal.x - cur.x) * k
      cur.y += (goal.y - cur.y) * k
      cur.w += (goal.w - cur.w) * k
      cur.h += (goal.h - cur.h) * k
      box.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0) scale(${cur.w / size.w}, ${cur.h / size.h})`
      const settled = Math.abs(goal.x - cur.x) + Math.abs(goal.w - cur.w) + Math.abs(goal.h - cur.h) < 0.5
      if (!target && settled) delete el.dataset.trail

      const moving = Math.abs(x - ax) + Math.abs(y - ay) + Math.abs(tilt) > 0.1
      if (moving || target || !settled) raf = requestAnimationFrame(tick)
    }
    const wake = () => {
      raf ||= requestAnimationFrame(tick)
    }

    const morph = (t: HTMLElement | null) => {
      if (t === target) return
      target = t
      if (t) {
        const r = t.getBoundingClientRect()
        size = { w: r.width + PAD * 2, h: r.height + PAD * 2 }
        const radius = Number.parseFloat(getComputedStyle(t).borderTopLeftRadius) || 0
        box.style.width = `${size.w}px`
        box.style.height = `${size.h}px`
        box.style.borderRadius = `${Math.min(radius, r.height / 2) + PAD}px`
        el.dataset.morph = ''
        el.dataset.trail = ''
      } else {
        delete el.dataset.morph
      }
    }

    const unmagnet = () => {
      if (magnet) magnet.el.style.translate = ''
      magnet = null
    }

    const sparkle = (dx: number, dy: number) => {
      const star = stars.current[next++ % TRAIL]
      if (!star) return
      const drift = () => (Math.random() - 0.5) * 16
      star.animate(
        [
          { transform: `translate3d(${x}px, ${y}px, 0) scale(1)`, opacity: 0.6 },
          {
            transform: `translate3d(${x - dx + drift()}px, ${y - dy + drift()}px, 0) scale(0.2)`,
            opacity: 0,
          },
        ],
        { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      )
    }

    const classify = (t: Element | null) => {
      over = t
      const mode = t?.closest(TEXTY)
        ? 'text'
        : t?.closest('[data-cursor="copy"]')
          ? 'copy'
          : t?.closest(CLICKY)
            ? 'link'
            : ''
      el.dataset.mode = mode
      if (label.current) label.current.textContent = mode === 'copy' ? 'copy' : ''
      const m = mode === 'text' ? null : t?.closest<HTMLElement>(MORPHY)
      morph(m && buttonLike(m) ? m : null)
      const g = t?.closest<HTMLElement>('.magnetic')
      if (g !== magnet?.el) {
        unmagnet()
        if (g) {
          const r = g.getBoundingClientRect()
          magnet = { el: g, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }
        }
      }
    }

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        delete el.dataset.show
        delete html.dataset.cursor
        return
      }
      const dx = e.clientX - x
      const dy = e.clientY - y
      x = e.clientX
      y = e.clientY
      if (!('show' in el.dataset)) {
        // First move (or back from outside the window): start where the pointer is, no swoop.
        ax = x
        ay = y
        Object.assign(cur, { x: x - DOT / 2, y: y - DOT / 2 })
        el.dataset.show = ''
        // Hide the native arrow only once ours is painted and on the pointer (fail safe).
        requestAnimationFrame(() => {
          if (arrow.current?.getBoundingClientRect().width) html.dataset.cursor = ''
        })
      }
      const t = e.target instanceof Element ? e.target : null
      if (t !== over) classify(t)
      if (magnet) {
        const mx = Math.max(-6, Math.min(6, (x - magnet.cx) * 0.18))
        const my = Math.max(-4, Math.min(4, (y - magnet.cy) * 0.25))
        magnet.el.style.translate = `${mx.toFixed(1)}px ${my.toFixed(1)}px`
      }
      travelled += Math.abs(dx) + Math.abs(dy)
      if (travelled > 56 && !el.dataset.mode && !target) {
        travelled = 0
        sparkle(dx, dy)
      }
      wake()
    }
    const leave = (e: PointerEvent) => {
      if (e.relatedTarget) return
      delete el.dataset.show
      delete html.dataset.cursor
      morph(null)
      unmagnet()
      over = null
    }
    const press = () => {
      el.dataset.down = ''
    }
    const release = () => {
      delete el.dataset.down
    }
    // Scrolling moves the page under a still pointer: re-check what it's over.
    const scrolled = () => {
      unmagnet()
      if ('show' in el.dataset) classify(document.elementFromPoint(x, y))
      wake()
    }

    addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerout', leave)
    addEventListener('pointerdown', press)
    addEventListener('pointerup', release)
    addEventListener('scroll', scrolled, { passive: true })
    return () => {
      delete html.dataset.cursor
      cancelAnimationFrame(raf)
      unmagnet()
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerout', leave)
      removeEventListener('pointerdown', press)
      removeEventListener('pointerup', release)
      removeEventListener('scroll', scrolled)
    }
  }, [on])

  if (!on) return null
  return (
    <div ref={root} className={s.cursor} aria-hidden>
      {Array.from({ length: TRAIL }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed pool of identical particles
          key={i}
          className={s.star}
          ref={(n) => {
            if (n) stars.current[i] = n
          }}
        />
      ))}
      <div ref={rect} className={s.rect} />
      <div ref={arrow} className={s.pos}>
        <svg className={s.arrow} width="17" height="23" viewBox="0 0 17 23" aria-hidden>
          <path d="M1.5 1.5V18.2l4.1-3.9 2.9 6.5 3-1.3-2.8-6.3h5.6z" />
        </svg>
        <HandMark />
      </div>
      <span ref={label} className={s.label} />
    </div>
  )
}
