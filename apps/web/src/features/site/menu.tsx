'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/design-system'
import s from '@/design-system/orbit.module.css'
import { NAV } from './nav'

/**
 * The small-screen menu: a button and a sheet, direct children of the bar's actions.
 * The open state lives on the bar (`data-open`), which the CSS reads to show the sheet.
 */
export function MobileMenu() {
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const bar = button.current?.closest('header')
    if (!bar) return
    bar.dataset.open = open ? 'true' : 'false'
    if (!open) return
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Node && bar.contains(e.target))) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <>
      <button
        ref={button}
        type="button"
        id="menu-btn"
        className={s.menu}
        aria-label={open ? 'Close menu' : 'Menu'}
        aria-expanded={open}
        aria-controls="menu-sheet"
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
      >
        <svg viewBox="0 0 20 14" aria-hidden>
          <path d="M0 1h20M0 7h20M0 13h20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {/* The page scrolls, so following a link closes the sheet. */}
      <nav id="menu-sheet" aria-label="Menu" className={s.sheet}>
        {NAV.map((item) => (
          <a key={item.label} href={item.href} onClick={() => setOpen(false)}>
            {item.label}
          </a>
        ))}
        <Link href="/connect" className={cn(s.btn, s.solid)} onClick={() => setOpen(false)}>
          Connect a domain <span className={s.beta}>Beta</span>
        </Link>
      </nav>
    </>
  )
}
