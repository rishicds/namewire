'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { buttonStyles, cn } from '@/design-system'

/**
 * Below lg the header scrolls away and hides its "Connect a domain" button, so this one stays at
 * the bottom of the screen once the hero (and its own buttons) is gone. It leaves the right-hand
 * corner to Wire and steps aside for the footer, which has the same links.
 */
export function MobileCta() {
  const [past, setPast] = useState(false)
  const [atFooter, setAtFooter] = useState(false)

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
      <Link href="/connect" className={buttonStyles({ size: 'lg', className: 'w-full shadow-lg' })}>
        Connect a domain <ArrowRight aria-hidden />
      </Link>
    </div>
  )
}
