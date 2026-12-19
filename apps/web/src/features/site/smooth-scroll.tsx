'use client'

import { ReactLenis } from 'lenis/react'
import { useEffect, useState } from 'react'

/**
 * Smooth page scrolling with Lenis, mounted only when the user hasn't asked for reduced motion.
 * Anchor links glide to their section; nested scrollers (textareas, code blocks, popovers)
 * keep their own native scrolling.
 */
export function SmoothScroll() {
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setEnabled(!query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return enabled ? (
    <ReactLenis root options={{ anchors: true, allowNestedScroll: true, autoRaf: true }} />
  ) : null
}
