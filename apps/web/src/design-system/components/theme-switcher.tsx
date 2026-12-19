'use client'

import { Check, Moon, Palette, Sun } from 'lucide-react'
import { type CSSProperties, type MouseEvent, useEffect, useId, useLayoutEffect, useState } from 'react'
import { cn } from '../cn'
import {
  applyStoredTheme,
  DEFAULT_THEME,
  isThemeId,
  setTheme,
  THEMES,
  type ThemeId,
  toggleMode,
} from '../theme'

/** Light/dark toggle with a circular View Transition reveal from the click point. */
export function ModeToggle({ className }: { className?: string }) {
  function onClick(e: MouseEvent<HTMLButtonElement>) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduce) {
      toggleMode()
      return
    }
    const { clientX: x, clientY: y } = e
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const t = document.startViewTransition(() => {
      toggleMode()
    })
    t.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        {
          duration: 520,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex size-9 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg',
        className,
      )}
    >
      {/* Both states are in the markup; CSS (effects.css) shows the right one, so SSR never mismatches. */}
      <span className="mode-icon-light">
        <Sun aria-hidden className="size-[18px]" />
        <span className="sr-only">Switch to dark mode</span>
      </span>
      <span className="mode-icon-dark">
        <Moon aria-hidden className="size-[18px]" />
        <span className="sr-only">Switch to light mode</span>
      </span>
    </button>
  )
}

/** Accent picker in a native popover (light-dismiss and Esc for free). */
export function AccentPicker({ className }: { className?: string }) {
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME)
  // Unique per instance: /design renders a second picker next to the header one.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const anchor = `--accent-picker-${uid}`

  useEffect(() => {
    const read = () => {
      const t = document.documentElement.getAttribute('data-theme')
      setThemeState(isThemeId(t) ? t : DEFAULT_THEME)
    }
    read()
    const onStorage = () => {
      applyStoredTheme()
      read()
    }
    addEventListener('storage', onStorage)
    return () => removeEventListener('storage', onStorage)
  }, [])

  function pick(id: ThemeId) {
    setTheme(id)
    setThemeState(id)
  }

  return (
    <div className={className}>
      <button
        type="button"
        popoverTarget={`accent-picker-${uid}`}
        style={{ anchorName: anchor } as CSSProperties}
        className="inline-flex size-9 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <Palette aria-hidden className="size-[18px]" />
        <span className="sr-only">Choose accent theme</span>
      </button>
      <div
        id={`accent-picker-${uid}`}
        style={{ positionAnchor: anchor } as CSSProperties}
        popover="auto"
        className="popover-anchored w-56 rounded-lg border border-border bg-surface p-1.5 text-fg shadow-lg"
      >
        <p className="px-2 pt-1 pb-2 font-mono text-[0.7rem] tracking-wide text-fg-subtle uppercase">
          Accent
        </p>
        <fieldset className="grid gap-0.5">
          <legend className="sr-only">Accent theme</legend>
          {THEMES.map((t) => (
            <label
              key={t.id}
              className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-surface-2 has-focus-visible:outline-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name={`accent-${uid}`}
                className="sr-only"
                checked={theme === t.id}
                onChange={() => pick(t.id)}
              />
              <span
                aria-hidden
                data-theme={t.id}
                className="size-5 rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] ring-1 ring-border"
              />
              <span className="flex-1">
                <span className="block font-medium">{t.label}</span>
                <span className="block text-xs text-fg-subtle">{t.blurb}</span>
              </span>
              {theme === t.id ? <Check aria-hidden className="size-4 text-accent" /> : null}
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  )
}

/** Header control: accent picker + mode toggle. Re-applies stored values after the dev remount. */
export function ThemeSwitcher({ className }: { className?: string }) {
  useLayoutEffect(applyStoredTheme, [])
  return (
    <div className={cn('flex items-center gap-0.5', className)}>
      <AccentPicker />
      <ModeToggle />
    </div>
  )
}
