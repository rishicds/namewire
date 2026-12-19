'use client'

import { useEffect, useRef } from 'react'
import s from '@/design-system/orbit.module.css'

const VIDEO =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/4b73c700-3112-4c07-bd48-0af2893dff7c.mp4'
const POSTER =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/0bf7409c-9fa2-4bef-a49d-34903dcc91ad.png'

/**
 * The painted sky behind the hero. `autoplay` alone doesn't start it reliably, so play() is
 * retried on canplay, when the tab becomes visible, and once on the first interaction.
 * Under reduced motion it stays on the still poster.
 */
export function SkyVideo() {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.muted = true
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      v.pause()
      return
    }
    const play = () => {
      if (v.paused) v.play()?.catch(() => {})
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') play()
    }
    const first = ['pointerdown', 'touchstart', 'scroll'] as const
    const once = () => {
      play()
      for (const e of first) removeEventListener(e, once)
    }
    play()
    v.addEventListener('canplay', play)
    document.addEventListener('visibilitychange', onVisible)
    for (const e of first) addEventListener(e, once, { passive: true })
    return () => {
      v.removeEventListener('canplay', play)
      document.removeEventListener('visibilitychange', onVisible)
      for (const e of first) removeEventListener(e, once)
    }
  }, [])

  return (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: no controls, so it can't take focus; it is decoration only
    <video
      ref={ref}
      className={s.sky}
      aria-hidden="true"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      poster={POSTER}
      src={VIDEO}
    />
  )
}
