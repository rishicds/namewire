# @namewire/web

The namewire website: the landing page, the living design system (`/design`) and the guided
**Connect** flow for people who have never heard of DNS (`/connect`).

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS v4 · `motion` · `lucide-react`.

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
    layout.tsx             fonts, pre-paint theme script, header/footer
    page.tsx               /          landing
    connect/page.tsx       /connect   guided flow
    design/page.tsx        /design    living design system
    api/lookup/route.ts    GET /api/lookup?domain=…  registry lookup via core's rdapLookup
  design-system/           the only place visuals are defined
    tokens.css             every color (OKLCH), themes, type/radius/shadow/motion tokens
    effects.css            shared utilities (dots, hairline, noise), keyframes, popovers
    theme.ts               theme names, storage keys, pre-paint script, toggle logic
    components/            Button, Card, Badge, Input/Textarea/Field, Kbd, Tabs, Terminal,
                           CodeBlock, CopyButton, Marquee, SpotlightCard, Steps, ThemeSwitcher
    index.ts               barrel: import { Button } from '@/design-system'
  features/
    landing/               landing sections + their copy (data.ts)
    connect/
      machine.ts           the wizard as a pure reducer + selectors (no React, no I/O)
      catalog.ts           platforms, domain companies, approximate prices (plain data)
      step-*.tsx, wizard.tsx   UI only; dispatches actions, calls lib/ for I/O
    site/                  header, footer, logo, GitHub star button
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

- **Mode**: no attribute means "follow the OS" (`color-scheme: light dark`). `data-mode="light|dark"`
  on `<html>` pins it. Every color is a `light-dark()` pair, so one declaration covers both modes.
- **Accent**: `data-theme="signal|aurora|ember|mono"` on `<html>`. A theme only sets hue/chroma
  knobs (`--accent-h`, `--accent-c`, `--accent-2-h`, `--neutral-h`, `--neutral-c`); the semantic
  tokens are derived from them.
- **No flash**: `themeScript` (in `theme.ts`) runs inline in `<head>` before first paint and reads
  `localStorage` (`nw-mode`, `nw-theme`). The mode toggle is two-state: flipping back to what the
  OS prefers forgets the override instead of pinning it.
- **Scoped previews**: any element can carry `data-theme`/`data-mode`; tokens are re-declared on
  those scopes, which is how `/design` shows all eight combinations side by side.
- Mode switches use a View Transition circular reveal; reduced motion gets an instant switch.

### Add a theme

1. In `design-system/tokens.css`, add a primitives block:

   ```css
   [data-theme='tide'] {
     --accent-h: 230;  --accent-c: 0.17;  --accent-2-h: 190;
     --neutral-h: 230; --neutral-c: 0.01;
   }
   ```
2. Add `{ id: 'tide', label: 'Tide', blurb: '…' }` to `THEMES` in `design-system/theme.ts`.
3. Open `/design` and check AA contrast for text on `--bg` and `--accent-fg` on `--accent` in both
   modes. If a hue needs it, override lightness for that theme (see the `mono` block).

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
