'use client'

import { ArrowLeft, X } from 'lucide-react'
import Link from 'next/link'
import { Fragment, type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/design-system'
import { FAQ, type Faq, GREETING } from './faq'
import { Mascot, type MascotMood, type MascotPose } from './mascot'
import s from './mascot.module.css'

/** Which pose the companion takes while each landing section fills the middle of the screen. */
const POSES: Record<string, MascotPose> = { how: 'idle', doors: 'type', safety: 'shield', coverage: 'idle' }
const KONAMI = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'
const HIDDEN_KEY = 'nw-mascot'
/** Links to this hash (the footer's "Ask Wire") bring Wire back and open the chat. */
const ASK_HASH = '#ask-wire'
const TYPING_MS = 650

/**
 * Wire, the satellite riding along on the landing page. It shows up after the hero, changes pose
 * per section and steps aside while a bigger mascot is on screen. In the right-hand gutter on wide
 * screens; a small floating button in the corner everywhere else. Clicking it opens a chat with
 * prebuilt questions. It can be dismissed for good; the footer's "Ask Wire" brings it back.
 *
 * Easter eggs: type "yes" and it celebrates; the Konami code sends it once around the screen.
 */
export function Companion() {
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [pose, setPose] = useState<MascotPose>('wave')
  const [egg, setEgg] = useState<MascotPose | null>(null)
  const [say, setSay] = useState<{ text: string }>()
  const [past, setPast] = useState(false)
  const [staged, setStaged] = useState(false)
  const [dismissed, setDismissed] = useState(true)
  const [open, setOpen] = useState(false)
  const [chat, setChat] = useState<ChatState>({ mood: 'happy', talking: false })

  const openChat = () => {
    localStorage.removeItem(HIDDEN_KEY)
    setDismissed(false)
    setChat({ mood: 'happy', talking: false })
    setOpen(true)
  }
  const closeChat = () => {
    setOpen(false)
    requestAnimationFrame(() => button.current?.focus())
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: openChat only sets state
  useEffect(() => {
    setDismissed(localStorage.getItem(HIDDEN_KEY) === 'off')
    if (location.hash === ASK_HASH) {
      history.replaceState(null, '', location.pathname + location.search)
      openChat()
    }
    const ask = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.(`a[href$="${ASK_HASH}"]`)) return
      e.preventDefault()
      openChat()
    }
    document.addEventListener('click', ask, true)
    return () => document.removeEventListener('click', ask, true)
  }, [])

  // Past the hero? (So the corner button never sits over the hero's buttons.)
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
    // Below lg Wire is a corner button over the content; it steps aside for the footer's links,
    // which also offer "Ask Wire".
    const footer = document.querySelector('footer')
    if (footer && matchMedia('(max-width: 1023px)').matches) stages.observe(footer)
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
      if (t.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return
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

  const show = (past && !staged && !dismissed) || egg !== null || open
  return (
    <div ref={root} className={s.companion} data-show={show || undefined} data-open={open || undefined}>
      {open ? (
        <ChatPanel
          onClose={closeChat}
          onHide={() => {
            localStorage.setItem(HIDDEN_KEY, 'off')
            setDismissed(true)
            setOpen(false)
          }}
          onState={setChat}
        />
      ) : (
        <button type="button" className={s.hint} onClick={openChat} tabIndex={-1} aria-hidden>
          Ask me
        </button>
      )}
      <Mascot
        pose={open ? 'idle' : (egg ?? pose)}
        mood={open ? chat.mood : undefined}
        talking={open && chat.talking}
        say={open ? undefined : say}
        stage={false}
        bubbleClassName={s.edgeBubble}
        className={s.companionFigure}
        onClick={() => (open ? closeChat() : openChat())}
        label={open ? 'Close the chat with Wire' : 'Ask Wire, the namewire satellite'}
        buttonRef={button}
        buttonProps={{ 'aria-expanded': open, 'aria-haspopup': 'dialog' }}
      />
      <button
        type="button"
        className={s.dismiss}
        aria-label="Hide Wire"
        onClick={() => {
          localStorage.setItem(HIDDEN_KEY, 'off')
          setDismissed(true)
          setOpen(false)
        }}
      >
        <X aria-hidden />
      </button>
    </div>
  )
}

interface ChatState {
  mood: MascotMood
  talking: boolean
}
type Message = { id: number; from: 'wire' | 'you'; text: string; links?: Faq['links'] }

/** `code` spans in an answer. */
function rich(text: string): ReactNode {
  return text.split(/`([^`]+)`/).map((part, i) =>
    i % 2 ? (
      <code key={part} className={s.chatCode}>
        {part}
      </code>
    ) : (
      <Fragment key={part}>{part}</Fragment>
    ),
  )
}

function ChatLink({ href, label, onAnchor }: { href: string; label: string; onAnchor: () => void }) {
  if (!href.startsWith('/')) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={s.chatLink}>
        {label}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    )
  }
  // Same-page sections stay plain anchors so Lenis glides to them.
  if (href.startsWith('/#')) {
    return (
      <a href={href} className={s.chatLink} onClick={onAnchor}>
        {label}
      </a>
    )
  }
  return (
    <Link href={href} className={s.chatLink}>
      {label}
    </Link>
  )
}

/**
 * The chat with Wire: prebuilt questions only, no free text and no network. History lives only
 * while the panel is open. Reports Wire's mood (and whether it's "typing") through `onState`.
 */
export function ChatPanel({
  onClose,
  onHide,
  onState,
  className,
}: {
  onClose: () => void
  onHide?: () => void
  onState?: (state: ChatState) => void
  className?: string
}) {
  const panel = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const timer = useRef(0)
  const [messages, setMessages] = useState<Message[]>([{ id: 0, from: 'wire', text: GREETING }])
  const [asked, setAsked] = useState<string[]>([])
  const [typing, setTyping] = useState(false)
  const [all, setAll] = useState(true)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    panel.current?.querySelector<HTMLButtonElement>('[data-chip]')?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('keydown', esc)
      clearTimeout(timer.current)
    }
  }, [])

  // Keep the newest message in view, and hand focus to the next chip once an answer lands.
  useEffect(() => {
    const el = list.current
    if (el) el.scrollTop = el.scrollHeight
    if (!typing && messages.length > 1)
      panel.current?.querySelector<HTMLButtonElement>('[data-chip]')?.focus()
  }, [messages, typing])

  const pick = (faq: Faq) => {
    const answer = () => {
      setTyping(false)
      setMessages((m) => [...m, { id: m.length, from: 'wire', text: faq.a, links: faq.links }])
      onState?.({ mood: faq.mood, talking: false })
    }
    setMessages((m) => [...m, { id: m.length, from: 'you', text: faq.q }])
    setAsked((a) => [...a.filter((id) => id !== faq.id), faq.id])
    setAll(false)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return answer()
    setTyping(true)
    onState?.({ mood: 'focused', talking: true })
    timer.current = window.setTimeout(answer, TYPING_MS)
  }

  // On phones the panel covers the page, so a section link closes it first.
  const onAnchor = () => {
    if (matchMedia('(max-width: 639px)').matches) onClose()
  }

  const chips = all ? FAQ : FAQ.filter((f) => !asked.includes(f.id)).slice(0, 3)
  return (
    <div
      ref={panel}
      role="dialog"
      aria-labelledby="wire-chat-title"
      className={cn(s.chat, className)}
      data-lenis-prevent
    >
      <div className={s.chatHead}>
        <p id="wire-chat-title" className={s.chatTitle}>
          Ask Wire
          <span className={s.chatSub}>Quick answers about namewire</span>
        </p>
        {onHide ? (
          <button type="button" className={s.chatHide} onClick={onHide}>
            Hide Wire
          </button>
        ) : null}
        <button type="button" className={s.chatClose} aria-label="Close" onClick={onClose}>
          <X aria-hidden />
        </button>
      </div>
      <ol ref={list} className={s.chatList} aria-live="polite" aria-relevant="additions">
        {messages.map((m) => (
          <li key={m.id} className={m.from === 'you' ? s.msgYou : s.msgWire}>
            <span className="sr-only">{m.from === 'you' ? 'You: ' : 'Wire: '}</span>
            {rich(m.text)}
            {m.links?.length ? (
              <span className={s.msgLinks}>
                {m.links.map((l) => (
                  <ChatLink key={l.href} {...l} onAnchor={onAnchor} />
                ))}
              </span>
            ) : null}
          </li>
        ))}
        {typing ? (
          <li className={cn(s.msgWire, s.typing)} aria-label="Wire is typing">
            <span />
            <span />
            <span />
          </li>
        ) : null}
      </ol>
      {typing ? null : (
        <fieldset className={s.chips}>
          <legend className="sr-only">Questions</legend>
          {chips.map((f) => (
            <button key={f.id} type="button" data-chip className={s.chip} onClick={() => pick(f)}>
              {f.q}
            </button>
          ))}
          {all ? null : (
            <button type="button" data-chip className={cn(s.chip, s.chipBack)} onClick={() => setAll(true)}>
              <ArrowLeft aria-hidden /> Back to questions
            </button>
          )}
        </fieldset>
      )}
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
