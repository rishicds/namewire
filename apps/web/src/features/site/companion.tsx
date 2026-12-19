'use client'

import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Mascot, type MascotPose } from './mascot'
import s from './mascot.module.css'

/** Which pose the companion takes while each landing section fills the middle of the screen. */
const POSES: Record<string, MascotPose> = { how: 'idle', doors: 'type', safety: 'shield', coverage: 'idle' }
const KONAMI = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'
const HIDDEN_KEY = 'nw-mascot'

/**
 * The satellite riding along in the right-hand gutter of the landing page. It shows up after the
 * hero, changes pose per section, and steps aside while a bigger mascot is on screen. Only on
 * screens wide enough to have an empty gutter (1400px+, CSS); it can be dismissed for good.
 *
 * Easter eggs: type "yes" and it celebrates; the Konami code sends it once around the screen.
 */
export function Companion() {
  const root = useRef<HTMLDivElement>(null)
  const [pose, setPose] = useState<MascotPose>('wave')
  const [egg, setEgg] = useState<MascotPose | null>(null)
  const [say, setSay] = useState<{ text: string }>()
  const [past, setPast] = useState(false)
  const [staged, setStaged] = useState(false)
  const [dismissed, setDismissed] = useState(true)

  useEffect(() => setDismissed(localStorage.getItem(HIDDEN_KEY) === 'off'), [])

  // Past the hero?
  useEffect(() => {
    const update = () => setPast(scrollY > innerHeight * 0.75)
    update()
    addEventListener('scroll', update, { passive: true })
    return () => removeEventListener('scroll', update)
  }, [])

  // Pose per section, and step aside while another mascot is in view.
  useEffect(() => {
    const sections = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const p = POSES[e.target.id]
          if (e.isIntersecting && p) setPose(p)
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    for (const id of Object.keys(POSES)) {
      const el = document.getElementById(id)
      if (el) sections.observe(el)
    }
    const visible = new Set<Element>()
    const stages = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target)
        else visible.delete(e.target)
      }
      setStaged(visible.size > 0)
    })
    for (const el of document.querySelectorAll('[data-mascot-stage]')) {
      if (!root.current?.contains(el)) stages.observe(el)
    }
    return () => {
      sections.disconnect()
      stages.disconnect()
    }
  }, [])

  // Easter eggs.
  useEffect(() => {
    let keys: string[] = []
    let done: ReturnType<typeof setTimeout>
    const party = (text: string) => {
      localStorage.removeItem(HIDDEN_KEY)
      setDismissed(false)
      setEgg('celebrate')
      setSay({ text })
      clearTimeout(done)
      done = setTimeout(() => setEgg(null), 3200)
    }
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable="true"]')) return
      keys = [...keys, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-10)
      const typed = keys.join(' ')
      if (typed.endsWith('y e s')) party('That’s all it takes. One yes.')
      if (typed === KONAMI) {
        keys = []
        party('Wheee!')
        orbit(root.current)
      }
    }
    addEventListener('keydown', down)
    return () => {
      removeEventListener('keydown', down)
      clearTimeout(done)
    }
  }, [])

  const show = (past && !staged && !dismissed) || egg !== null
  return (
    <div ref={root} className={s.companion} data-show={show || undefined}>
      <Mascot pose={egg ?? pose} say={say} stage={false} bubbleClassName={s.edgeBubble} />
      <button
        type="button"
        className={s.dismiss}
        aria-label="Hide the satellite"
        onClick={() => {
          localStorage.setItem(HIDDEN_KEY, 'off')
          setDismissed(true)
        }}
      >
        <X aria-hidden />
      </button>
    </div>
  )
}

/** One lap around the middle of the screen, then home. Skipped under reduced motion. */
function orbit(el: HTMLElement | null) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const r = el.getBoundingClientRect()
  const cx = innerWidth / 2 - (r.left + r.width / 2)
  const cy = innerHeight / 2 - (r.top + r.height / 2)
  const start = Math.atan2(-cy / (innerHeight * 0.32), -cx / (innerWidth * 0.36))
  const lap = Array.from({ length: 25 }, (_, i) => {
    const a = start + (i / 24) * Math.PI * 2
    const x = cx + Math.cos(a) * innerWidth * 0.36
    const y = cy + Math.sin(a) * innerHeight * 0.32
    return { transform: `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) rotate(${i * 15}deg)` }
  })
  el.animate([{ transform: 'none' }, ...lap, { transform: 'none' }], {
    duration: 3400,
    easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
  })
}
