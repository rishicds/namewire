# @namewire/web

The namewire website: the landing page, the living design system (`/design`) and the guided
**Connect** flow for people who have never heard of DNS (`/connect`).

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS v4 · Inter (variable, `opsz`) via
`next/font` · `motion` · `lenis` (smooth scroll) · `lottie-web` (light player) · `lucide-react`.

## Run it

From the repo root:

```sh
pnpm install
pnpm --filter @namewire/web dev     # http://localhost:3000
pnpm --filter @namewire/web build   # production build + type check
pnpm --filter @namewire/web test    # wizard state-machine tests (vitest)
```

No build of `@namewire/core` is needed. `next.config.ts` aliases `@namewire/core` to its
TypeScript source (`packages/core/src/index.ts`), because Turbopack has no custom export
conditions. TypeScript resolves the same source through `customConditions: ["@namewire/source"]`.

## Structure

```
src/
  app/                     routes only: compose features, no logic
    layout.tsx             fonts, pre-paint theme + intro scripts, header/footer, smooth scroll
    page.tsx               /          landing
    connect/page.tsx       /connect   guided flow
    design/page.tsx        /design    living design system
    api/lookup/route.ts    GET /api/lookup?domain=…  registry lookup via core's rdapLookup
  design-system/           the only place visuals are defined
    tokens.css             every color (OKLCH + the Orbit ink tiers), themes, the hero's --u
                           scale, type/radius/shadow/motion tokens
    orbit.module.css       the hero and header bar (Orbit spec, every size in --u)
    effects.css            Lottie color classes, keyframes, popovers, view transitions
    theme.ts               theme names, storage keys, pre-paint script, toggle logic
    components/            Button, Card, Badge, Input/Textarea/Field, Kbd, Tabs, Terminal,
                           CodeBlock, CopyButton, Lottie, Steps, ThemeSwitcher
    use-in-view.ts         IntersectionObserver hook (Lottie, satellite)
    index.ts               barrel: import { Button } from '@/design-system'
  features/
    landing/               landing sections + their copy (data.ts); hero.tsx, sky-video.tsx,
                           intro.ts (entrance scripts), lottie/*.lottie.json (step icons)
    connect/
      machine.ts           the wizard as a pure reducer + selectors (no React, no I/O)
      catalog.ts           platforms, domain companies, approximate prices (plain data)
      step-*.tsx, wizard.tsx   UI only; dispatches actions, calls lib/ for I/O
      live.lottie.json     the check that draws on when a site goes live
    site/                  header (+ mobile menu), footer, logo, GitHub star button,
                           satellite.tsx (the mascot), smooth-scroll.tsx (Lenis)
    design/                client-only demos for /design
  lib/
    connect-service.ts     THE seam to the future backend (see below)
    lookup.ts              browser client for /api/lookup
    site.ts                repo/npm links (REPO_URL from core), live GitHub star count
```

Layers: `app/` composes, `features/` owns behaviour, `design-system/` owns looks, `lib/` owns I/O.
Business rules (plans, paste parsing, plain-words copy) come from `@namewire/core`, so the web,
CLI and MCP say the same thing.

## Theming

The default look is **Orbit**: a black page, white ink in tiers (`--ink`, `--ink-nav`, `--ink-sub`…),
glass and hairlines, and the hero painting's mint (accent) and violet (accent-2) as the only color.

- **Mode**: dark is the default (`color-scheme: dark`). `data-mode="light"` on `<html>` switches to
  paper: white page, black ink, darker mint and violet so text stays AA. Every color is a
  `light-dark()` pair, so one declaration covers both modes. The mode toggle is two-state; going
  back to dark forgets the stored override.
- **Landing is pinned**: `/` wraps its content in `data-landing`, and `:root:has([data-landing])`
  forces Orbit + dark there whatever is stored, because the hero is a night-sky painting. The
  footer's appearance controls are hidden on that page. Light mode applies to `/connect` and
  `/design`.
- **Accent**: `data-theme="orbit|ember|mono"` on `<html>`. A theme only sets hue/chroma knobs
  (`--accent-h`, `--accent-c`, `--accent-2-h`, `--accent-2-c`); the semantic tokens derive from them.
- **No flash**: `themeScript` (in `theme.ts`) runs inline in `<head>` before first paint and reads
  `localStorage` (`nw-mode`, `nw-theme`).
- **Scoped previews**: any element can carry `data-theme`/`data-mode`; tokens are re-declared on
  those scopes, which is how `/design` shows all six combinations side by side.
- **Hero scale**: `--u` is one pixel of the 1563×1006 reference render; the hero and header bar
  size everything as `calc(N * var(--u))` so they scale as one unit. Don't round those values.
- **Motion**: Lenis smooth-scrolls the page (anchors included) and is not mounted under
  `prefers-reduced-motion`. Lottie files play once in view and show their last frame under reduced
  motion; the hero video stays on its poster.

### Add a theme

1. In `design-system/tokens.css`, add a primitives block:

   ```css
   [data-theme='tide'] {
     --accent-h: 230; --accent-c: 0.12;
     --accent-2-h: 190; --accent-2-c: 0.14;
   }
   ```
2. Add `{ id: 'tide', label: 'Tide', blurb: '…' }` to `THEMES` in `design-system/theme.ts`.
3. Open `/design` and check AA contrast for text on `--bg` and `--accent-fg` on `--accent` in both
   modes. If a hue needs it, override lightness for that theme (see the `mono` block).

### Lottie files

Hand-written shape-layer JSON with trim paths (no third-party files). Strokes and fills carry a
class (`cl: "s-ink" | "s-dim" | "s-mint" | "s-violet" | "f-mint" | "f-ink"`) that `effects.css`
paints with theme tokens, so one file works in every theme and mode. Render with
`<Lottie data={json} />` from the design system; it loads the light player lazily when in view.

## Add a component

1. Create `design-system/components/<name>.tsx`. Read color only through semantic utilities
   (`bg-surface`, `text-fg-muted`, `border-border`, `bg-accent`…), never raw values.
2. Variants: a small `Record<Variant, string>` map is enough (see `button.tsx`). Export an
   `xStyles()` recipe if links need the same look.
3. Add `'use client'` only if it needs state, effects or event handlers.
4. Put spatial animation behind `motion-safe:` or `prefers-reduced-motion`.
5. Export it from `design-system/index.ts` and show every state on `/design`.

## Seams for v0.2 (sign-in, OAuth, encrypted token store)

Everything server-side the Connect flow will need goes through **`src/lib/connect-service.ts`**:

- `connectAccount()`: OAuth redirect, token test-and-store, or manual. Today: simulated success.
- `applyPlan()`: apply an approved plan and stream Checking → Securing → Live. Today: timers.
- `IS_PREVIEW`: while `true`, the UI shows "Preview: accounts aren't connected yet".

Two related `TODO(v0.2)` markers: `buildPlan()` in `features/connect/machine.ts` (build the plan
on the server with live records) and `previewRecords()` in `features/connect/catalog.ts` (real
records from the platform API for Vercel, Netlify and Fly).

## Plain-language rule

On `/connect`, the words DNS, CNAME, TXT and nameserver appear only inside "Show details"
(`features/connect/details.tsx`). Keep it that way when editing copy.
