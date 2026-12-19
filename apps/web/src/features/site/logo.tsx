import s from '@/design-system/orbit.module.css'

/**
 * The mark: a ringed planet (the domain) with its ring passing behind and in front of it.
 * The gap and the front-ring cut use the page background, so the mark works on any page.
 */
export function LogoMark({ className = s.mark }: { className?: string }) {
  const ring = {
    cx: 13.25,
    cy: 8.4,
    rx: 13.2,
    ry: 2.9,
    transform: 'rotate(-25 13.25 8.4)',
  }
  return (
    <svg viewBox="0 0 26.9 16.6" fill="none" aria-hidden className={className}>
      <ellipse {...ring} stroke="currentColor" strokeWidth="1.25" />
      <circle cx="13.25" cy="8.4" r="8.8" fill="var(--bg)" />
      <circle cx="13.25" cy="8.4" r="8.1" fill="currentColor" />
      <ellipse {...ring} stroke="var(--bg)" strokeWidth="0.9" strokeDasharray="28.2 28.2" />
      <ellipse {...ring} stroke="currentColor" strokeWidth="1.25" strokeDasharray="28.2 28.2" />
    </svg>
  )
}

/** Mark + wordmark, sized in --u (header). */
export function Logo() {
  return (
    <>
      <LogoMark />
      <span className={s.word}>namewire</span>
    </>
  )
}
