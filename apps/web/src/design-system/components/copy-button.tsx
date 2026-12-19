'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../cn'

export interface CopyButtonProps {
  value: string
  /** Accessible name, e.g. "Copy command". */
  label?: string
  className?: string
}

export function CopyButton({ value, label = 'Copy', className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {}
  }
  return (
    <button
      type="button"
      data-cursor="copy"
      onClick={copy}
      className={cn(
        'relative inline-flex size-8 items-center justify-center rounded-sm text-current opacity-70 transition-[opacity,background-color] hover:bg-white/10 hover:opacity-100 after:absolute after:-inset-1.5',
        className,
      )}
    >
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied' : label}
      </span>
      {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
    </button>
  )
}
