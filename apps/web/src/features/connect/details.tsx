import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/design-system'

/**
 * "Show details": the only place technical words (record types, hosts) may appear in the
 * Connect flow. Native <details>, so it works without JS and with the keyboard.
 */
export function Details({
  summary = 'Show details',
  children,
  className,
}: {
  summary?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <details className={cn('group/details', className)}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm text-fg-muted select-none hover:text-fg [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden
          className="size-4 transition-transform duration-(--duration-fast) group-open/details:rotate-180"
        />
        {summary}
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  )
}

/** Raw lines in a dark mono panel. */
export function RawLines({ lines }: { lines: string[] }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-white/10 bg-term-bg p-4 font-mono text-xs leading-6 text-term-fg [color-scheme:dark]">
      {lines.map((l, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: static lines, may repeat
          key={i}
          className={cn(
            'block',
            l.startsWith('+') && 'text-term-add',
            l.startsWith('-') && 'text-term-del',
            l.startsWith('~') && 'text-term-warn',
          )}
        >
          {l}
        </span>
      ))}
    </pre>
  )
}
