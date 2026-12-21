import type { ReactNode } from 'react'

/** Long-form building blocks for guides, in the docs' type scale. */
export const H2 = ({ children }: { children: ReactNode }) => (
  <h2 className="mt-14 text-display-sm font-medium">{children}</h2>
)
export const P = ({ children }: { children: ReactNode }) => (
  <p className="mt-4 max-w-[70ch] leading-7 text-fg-muted">{children}</p>
)
export const C = ({ children }: { children: ReactNode }) => (
  <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[0.9em] text-fg">{children}</code>
)
export const Steps = ({ children }: { children: ReactNode }) => (
  <ol className="mt-4 grid max-w-[70ch] list-decimal gap-2 pl-5 leading-7 text-fg-muted marker:text-fg-subtle">
    {children}
  </ol>
)
export const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    href={href}
    className="text-fg underline decoration-border-strong underline-offset-4 hover:decoration-fg"
  >
    {children}
  </a>
)
export const Ul = ({ children }: { children: ReactNode }) => (
  <ul className="mt-4 grid max-w-[70ch] list-disc gap-2 pl-5 leading-7 text-fg-muted marker:text-fg-subtle">
    {children}
  </ul>
)
