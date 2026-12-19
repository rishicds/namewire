import { cn } from '../cn'
import { CopyButton } from './copy-button'

export interface CodeBlockProps {
  code: string
  /** Shown in the header, e.g. "terminal" or ".mcp.json". */
  label?: string
  /** Prefix each line with a `$` prompt (for shell commands). */
  prompt?: boolean
  className?: string
}

export function CodeBlock({ code, label, prompt, className }: CodeBlockProps) {
  return (
    <div
      className={cn(
        'group overflow-hidden rounded-lg border border-white/10 bg-term-bg text-term-fg [color-scheme:dark]',
        className,
      )}
    >
      <div className="flex h-9 items-center justify-between border-b border-white/5 pr-1 pl-4">
        <span className="font-mono text-xs text-term-dim">{label}</span>
        <CopyButton value={code} label={label ? `Copy ${label}` : 'Copy code'} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[0.8rem] leading-6 sm:text-sm">
        <code>
          {prompt
            ? code.split('\n').map((line, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: lines of a static snippet; duplicates are possible
                <span key={i} className="block">
                  <span aria-hidden className="mr-3 select-none text-term-accent">
                    $
                  </span>
                  {line}
                </span>
              ))
            : code}
        </code>
      </pre>
    </div>
  )
}
