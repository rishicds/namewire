'use client'

import { useState } from 'react'
import { cn } from '@/design-system'
import s from '@/design-system/orbit.module.css'

const COMMAND = 'npx namewire connect'

/** The hero's ghost CTA: shows the CLI command and copies it. */
export function CopyCommand() {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(COMMAND)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {}
  }
  return (
    <button type="button" className={cn(s.btn, s.ghost)} data-cursor="copy" data-intro-last onClick={copy}>
      <span aria-hidden>{copied ? 'Copied' : COMMAND}</span>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied npx namewire connect' : 'Copy npx namewire connect'}
      </span>
    </button>
  )
}
