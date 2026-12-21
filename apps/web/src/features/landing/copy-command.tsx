'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { buttonStyles, cn } from '@/design-system'
import s from '@/design-system/orbit.module.css'
import { AGENT_PROMPT, CONNECT_COMMAND } from './data'

function useCopy(text: string) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {}
  }
  return { copied, copy }
}

/** The hero's ghost CTA: copies a prompt to paste into any coding agent. */
export function CopyPrompt({ className }: { className?: string }) {
  const { copied, copy } = useCopy(AGENT_PROMPT)
  return (
    <button type="button" className={cn(s.btn, s.ghost, className)} data-cursor="copy" onClick={copy}>
      <span aria-hidden>{copied ? 'Copied. Paste it in' : 'Copy AI prompt'}</span>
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

/** A labeled button that copies the agent prompt (the prompt card under the hero). */
export function CopyPromptButton() {
  const { copied, copy } = useCopy(AGENT_PROMPT)
  return (
    <button type="button" className={buttonStyles({ size: 'sm' })} data-cursor="copy" onClick={copy}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      <span aria-live="polite">{copied ? 'Copied' : 'Copy prompt'}</span>
    </button>
  )
}
