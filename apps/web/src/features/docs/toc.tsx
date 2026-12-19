'use client'

import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/design-system'
import type { TocItem } from './data'

const flat = (items: TocItem[]): string[] => items.flatMap((i) => [i.id, ...flat(i.children ?? [])])

/** The id of the last heading that has scrolled past the top fifth of the screen. */
function useActiveId(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el)
    // The observer only says *when* to look; positions are re-read every time, because a long
    // jump (a sidebar click) moves headings across the band without reporting each one.
    const io = new IntersectionObserver(
      () => {
        const line = window.innerHeight * 0.2
        setActive(els.filter((el) => el.getBoundingClientRect().top < line).at(-1)?.id ?? ids[0])
      },
      // A thin band near the top: a heading crossing it, either way, flips the active section.
      { rootMargin: '0px 0px -80% 0px' },
    )
    for (const el of els) io.observe(el)
    return () => io.disconnect()
  }, [ids])
  return active
}

function Links({ items, active, onPick }: { items: TocItem[]; active?: string; onPick?: () => void }) {
  return (
    <ul className="grid gap-0.5">
      {items.map((item) => {
        const inside = item.id === active || flat(item.children ?? []).includes(active ?? '')
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              onClick={onPick}
              aria-current={item.id === active ? 'location' : undefined}
              className={cn(
                'block rounded-sm py-1 text-sm transition-colors hover:text-fg',
                inside ? 'text-fg' : 'text-fg-muted',
              )}
            >
              {item.label}
            </a>
            {item.children ? (
              <ul className="mt-0.5 mb-2 grid gap-0.5 border-l border-border">
                {item.children.map((c) => (
                  <li key={c.id}>
                    <a
                      href={`#${c.id}`}
                      onClick={onPick}
                      aria-current={c.id === active ? 'location' : undefined}
                      className={cn(
                        '-ml-px block border-l py-1 pl-3 text-[0.8125rem] transition-colors hover:text-fg',
                        c.id === active ? 'border-accent text-fg' : 'border-transparent text-fg-subtle',
                        item.id === 'cli' && 'font-mono',
                      )}
                    >
                      {c.label}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * `sidebar`: sticky list for wide screens. `menu`: a collapsible “On this page” bar for small
 * ones; place it inside the tall content column so it can stick.
 */
export function DocsToc({ items, variant }: { items: TocItem[]; variant: 'sidebar' | 'menu' }) {
  const [ids] = useState(() => flat(items))
  const active = useActiveId(ids)
  const [open, setOpen] = useState(false)

  if (variant === 'sidebar')
    return (
      <nav
        aria-label="On this page"
        data-lenis-prevent
        className="sticky top-6 hidden max-h-[calc(100dvh-3rem)] overflow-y-auto pr-2 pb-8 lg:block"
      >
        <p className="mb-3 text-sm text-fg-subtle">On this page</p>
        <Links items={items} active={active} />
      </nav>
    )

  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="sticky top-3 z-10 rounded-lg border border-border bg-bg/90 backdrop-blur lg:hidden"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span>
          <span className="text-fg-subtle">On this page: </span>
          {items.flatMap((i) => [i, ...(i.children ?? [])]).find((i) => i.id === active)?.label}
        </span>
        <ChevronDown aria-hidden className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </summary>
      <div data-lenis-prevent className="max-h-[60dvh] overflow-y-auto border-t border-border px-4 py-3">
        <Links items={items} active={active} onPick={() => setOpen(false)} />
      </div>
    </details>
  )
}
