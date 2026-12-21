'use client'

import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { buttonStyles, cn } from '@/design-system'
import { AGENT_PROMPT } from './data'

/**
 * Below lg the hero's buttons scroll away, so the primary action, Copy prompt, stays at the bottom
 * of the screen once the hero is gone. It leaves the right-hand corner to Wire and steps aside for
 * the footer.
 */
export function MobileCta() {
  const [past, setPast] = useState(false)
  const [atFooter, setAtFooter] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const update = () => setPast(scrollY > innerHeight * 0.75)
    update()
    addEventListener('scroll', update, { passive: true })
    const footer = document.querySelector('footer')
    const io = new IntersectionObserver(([e]) => setAtFooter(Boolean(e?.isIntersecting)))
    if (footer) io.observe(footer)
    return () => {
      removeEventListener('scroll', update)
      io.disconnect()
    }
  }, [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(AGENT_PROMPT)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {}
  }

  const show = past && !atFooter
  return (
    <div
      className={cn(
        'fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-3 right-[5rem] z-40 lg:hidden',
        'transition-[opacity,translate] duration-300 motion-reduce:transition-none',
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
      )}
      inert={!show}
    >
      <button
        type="button"
        onClick={copy}
        className={buttonStyles({ size: 'lg', className: 'w-full shadow-lg' })}
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        <span aria-live="polite">{copied ? 'Copied. Paste it into your agent' : 'Copy prompt'}</span>
      </button>
    </div>
  )
}
