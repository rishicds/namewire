/**
 * Theme system contract, shared by the pre-paint script (layout), the switcher and /design.
 * Colors live in tokens.css; this file only knows names and storage keys.
 */

export const THEMES = [
  { id: 'signal', label: 'Signal', blurb: 'Terminal green. The default.' },
  { id: 'aurora', label: 'Aurora', blurb: 'Violet into teal.' },
  { id: 'ember', label: 'Ember', blurb: 'Warm amber and coral.' },
  { id: 'mono', label: 'Mono', blurb: 'Ink only. No hue.' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']
export type Mode = 'light' | 'dark'

export const DEFAULT_THEME: ThemeId = 'signal'
export const MODE_KEY = 'nw-mode'
export const THEME_KEY = 'nw-theme'

export const isThemeId = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v)

/**
 * Runs inline in <head> before first paint. No stored mode = no attribute = follow the OS
 * via `color-scheme: light dark`. Wrapped in try/catch because storage can be blocked.
 */
export const themeScript = `(function(){try{var d=document.documentElement,m=localStorage.getItem('${MODE_KEY}'),t=localStorage.getItem('${THEME_KEY}');if(m==='light'||m==='dark')d.setAttribute('data-mode',m);if(${JSON.stringify(THEMES.map((t) => t.id))}.indexOf(t)>-1)d.setAttribute('data-theme',t)}catch(e){}})()`

/** Re-apply stored values (React Strict Mode resets <html> attributes on the dev remount). */
export function applyStoredTheme() {
  const d = document.documentElement
  try {
    const m = localStorage.getItem(MODE_KEY)
    const t = localStorage.getItem(THEME_KEY)
    if (m === 'light' || m === 'dark') d.setAttribute('data-mode', m)
    else d.removeAttribute('data-mode')
    d.setAttribute('data-theme', isThemeId(t) ? t : DEFAULT_THEME)
  } catch {}
}

const systemMode = (): Mode => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

export const renderedMode = (): Mode => {
  const m = document.documentElement.getAttribute('data-mode')
  return m === 'light' || m === 'dark' ? m : systemMode()
}

/**
 * Two-state toggle (Modern Web Guidance): flip what the user sees. If that lands on the
 * system preference, forget the override instead of pinning it.
 */
export function toggleMode(): Mode {
  const next: Mode = renderedMode() === 'dark' ? 'light' : 'dark'
  const d = document.documentElement
  try {
    if (next === systemMode()) localStorage.removeItem(MODE_KEY)
    else localStorage.setItem(MODE_KEY, next)
  } catch {}
  if (next === systemMode()) d.removeAttribute('data-mode')
  else d.setAttribute('data-mode', next)
  return next
}

export function setTheme(id: ThemeId) {
  document.documentElement.setAttribute('data-theme', id)
  try {
    if (id === DEFAULT_THEME) localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, id)
  } catch {}
}
