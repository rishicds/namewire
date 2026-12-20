'use client'

import { useEffect, useRef } from 'react'

/**
 * The 24s launch video, under "Works today with". Muted and looping while it is on screen; it never
 * plays by itself under reduced motion, and the controls are always there (sound included).
 */
export function LaunchVideo() {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) video.play().catch(() => {})
        else video.pause()
      },
      { threshold: 0.5 },
    )
    io.observe(video)
    return () => io.disconnect()
  }, [])

  return (
    <section aria-labelledby="launch-video" className="mx-auto max-w-5xl px-5 pt-14 max-sm:pt-10 sm:pt-20">
      <h2 id="launch-video" className="sr-only">
        namewire in 24 seconds
      </h2>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl">
        <video
          ref={ref}
          className="block aspect-video w-full"
          src="/media/namewire-launch.mp4"
          poster="/media/namewire-launch.jpg"
          muted
          loop
          playsInline
          controls
          preload="none"
        />
      </div>
    </section>
  )
}
