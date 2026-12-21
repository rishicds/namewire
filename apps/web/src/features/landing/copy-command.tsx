'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/design-system'
import s from '@/design-system/orbit.module.css'
import { AGENT_PROMPT, CONNECT_COMMAND } from './data'

function useCopy(text: string) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {}
  }
  return { copied, copy }
}

/** The hero's primary CTA: copies a prompt to paste into any coding agent. */
export function CopyPrompt({ className }: { className?: string }) {
  const { copied, copy } = useCopy(AGENT_PROMPT)
  return (
    <button type="button" className={cn(s.btn, s.solid, className)} data-cursor="copy" onClick={copy}>
      <span aria-hidden>{copied ? 'Paste in your agent' : 'Copy prompt'}</span>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Prompt copied. Paste it into your coding agent.' : 'Copy a prompt for your coding agent'}
      </span>
    </button>
  )
}

/** The CLI command, small, above the buttons: for people who'd rather type it themselves. */
export function CopyCommand() {
  const { copied, copy } = useCopy(CONNECT_COMMAND)
  return (
    <button type="button" className={s.cmd} data-cursor="copy" onClick={copy}>
      <span aria-hidden className={s.cmdPrompt}>
        $
      </span>
      {CONNECT_COMMAND}
      {copied ? <Check aria-hidden className={s.cmdIcon} /> : <Copy aria-hidden className={s.cmdIcon} />}
      <span className="sr-only" aria-live="polite">
        {copied ? `Copied ${CONNECT_COMMAND}` : 'Copy command'}
      </span>
    </button>
  )
}
