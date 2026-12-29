# @rishicds/namewire-web

The namewire website: the landing page, the living design system (`/design`) and the guided
**Connect** flow for people who have never heard of DNS (`/connect`).

Next.js 16 (App Router, Turbopack) · React 19 · Tailwind CSS v4 · Inter (variable, `opsz`) via
`next/font` · `motion` · `lenis` (smooth scroll) · `lottie-web` (light player) · `lucide-react`.

## Run it

From the repo root:

```sh
pnpm install
pnpm --filter @rishicds/namewire-web dev     # http://localhost:3000
pnpm --filter @rishicds/namewire-web build   # production build + type check
pnpm --filter @rishicds/namewire-web test    # wizard state-machine tests (vitest)
pnpm storybook                      # Storybook at http://localhost:6006
pnpm --filter @rishicds/namewire-web build-storybook   # static Storybook in apps/web/storybook-static
```

No build of `@rishicds/namewire-core` is needed. `next.config.ts` aliases `@rishicds/namewire-core` to its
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
    docs/page.tsx          /docs      install, CLI, providers, config, MCP, troubleshooting
    privacy/ terms/        /privacy, /terms: written from what db/schema.sql stores; bump
                           LEGAL_UPDATED (lib/site.ts) with any edit
    contact/page.tsx       /contact   discussions, issues, private security reports, maintainer
    not-found.tsx          custom 404 (the lost satellite)
    sitemap.ts robots.ts   sitemap.test.ts fails if an indexable page is missing from the sitemap
    icon.svg icon1.tsx     tab icon, plus 192/512 PNGs for the manifest (drawn by site/app-icon.tsx)
    api/lookup/route.ts    GET /api/lookup?domain=…  registry lookup via core's rdapLookup
  design-system/           the only place visuals are defined
    tokens.css             every color (OKLCH + the Orbit ink tiers), themes, the hero's --u
                           scale, type/radius/shadow/motion tokens
    orbit.module.css       the hero and header bar (Orbit spec, every size in --u)
    effects.css            Lottie color classes, keyframes, popovers, view transitions
    theme.ts               theme names, storage keys, pre-paint script, toggle logic
    components/            Button, Card, Badge, Input/Textarea/Field, Kbd, Tabs, Terminal,
                           CodeBlock, CopyButton, Lottie, Steps, ThemeSwitcher
    use-in-view.ts         IntersectionObserver hook (Lottie, mascot)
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
                           mascot.tsx (the satellite), companion.tsx (its landing ride-along),
                           cursor.tsx (site cursor), smooth-scroll.tsx (Lenis)
    design/                client-only demos for /design
    docs/                  /docs content: data.ts (commands, plugins, env vars, MCP tools, TOC;
                           copied from the CLI and plugin sources), docs.tsx, toc.tsx (sidebar)
  lib/
    connect-service.ts     THE seam to the future backend (see below)
    lookup.ts              browser client for /api/lookup
    site.ts                repo/npm links (REPO_URL from core), live GitHub star count
```

## Storybook

Storybook 11 with `@storybook/nextjs-vite`. Every design-system component, the mascot and each
Connect wizard step has a `*.stories.tsx` next to it, with all variants and a few interaction
states (`play` functions). Config is in `.storybook/`:

- `preview.tsx` loads `src/app/globals.css` (tokens, Tailwind, effects) and adds toolbar
  switches for **Theme** (orbit, ember, mono) and **Mode** (dark, light). They set `data-theme` /
  `data-mode` on `<html>`, like the app's pre-paint script. The default background is black.
- `main.ts` adds Tailwind v4 as a Vite plugin and resolves `@rishicds/namewire-core` to its TypeScript
  source through the `@namewire/source` condition. The framework reads the `@/` alias from
  `tsconfig.json`.
- Fonts: the stories fall back to the system sans and mono; Inter and Geist Mono come from
  `next/font` in `layout.tsx`, which Storybook doesn't render.

Stories are type-checked with the app but never imported by a route, so `next build` ignores
them. Add a story when you add a component (see below).

Layers: `app/` composes, `features/` owns behaviour, `design-system/` owns looks, `lib/` owns I/O.
Business rules (plans, paste parsing, plain-words copy) come from `@rishicds/namewire-core`, so the web,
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

### Mascot and cursor

- **Mascot** (`features/site/mascot.tsx`): one original SVG character, a satellite with solar-panel
  arms. `<Mascot pose="idle|wave|type|shield|star|celebrate|lost" />`, or `scene` to draw it plugging
  its wire into the planet (`connected` lights the port). It bobs, blinks, glances around, follows
  the cursor with its eyes, and answers a poke (it's a button) with a wiggle and a short line from
  `LINES`. Pass `say={{ text }}` to make it talk. It's on how-it-works, the OSS card, the wizard's
  Live step (celebrates), `/design` (every pose) and the 404 page.
- **Companion** (`companion.tsx`, landing only): rides in the right gutter after the hero, only at
  1400px+ where the gutter is empty; types on the CLI section, holds a shield on Safety, and steps
  aside while another mascot (`data-mascot-stage`) is on screen. Dismissible (`nw-mascot` in
  localStorage). Easter eggs: type "yes", or the Konami code for a lap around the screen.
- **Cursor** (`cursor.tsx`, mounted once in the root layout): a white arrow with its tip on the
  hotspot; it tilts with motion, squishes on press, turns mint on text links, and morphs into an
  outline around buttons (their own radius), with a "copy" tag on `[data-cursor="copy"]`.
  `data-cursor="arrow"` opts a button out of the morph. Primary buttons carry `magnetic` and lean
  toward it. It only mounts for `(pointer: fine)` without reduced motion, and only hides the native
  cursor after its first paint; inputs, textareas and code keep the I-beam (`effects.css`).
- **Stars** (`landing/star-drift.tsx`): two faint star layers behind the landing sections that
  drift at different speeds on scroll (static under reduced motion). Under reduced motion every
  mascot animation stops too (the global switch in `globals.css`); faces and words still change.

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
5. Export it from `design-system/index.ts`, show every state on `/design`, and add a
   `<name>.stories.tsx` next to it.

## Server seam (Connect API & per-user Kit)

Everything server-side the Connect flow uses goes through **`src/lib/connect-service.ts`**, which
calls the Next.js route handlers under `src/app/api/`. On the server, **`src/lib/server/kit.ts`**
exposes `PLUGINS` and builds a per-user `@rishicds/namewire-core` `Kit` (`kitFor(userId)`) backed
by that user's stored encrypted connections and `pgStore(userId)`:

- `connectAccount(pluginId, credentials)`: sends `POST /api/connections`, where the server tests the
  key with one read call and stores it encrypted.
- `listConnections()` / `removeConnection(pluginId)`: reads or removes linked accounts via
  `GET` / `DELETE /api/connections`.
- `getPlugin(id)`: fetches public plugin metadata (never stored credentials) via
  `GET /api/plugins/:id`.
- `planConnect(input)`: builds a real plan from live records via `POST /api/plans`.
- `applyPlan(plan, onPhase, signal)`: calls `POST /api/plans/:id/apply`, returns a `followUp` plan
  when the platform asks for an extra ownership record, and otherwise delegates to `waitUntilLive()`
  to poll `/api/verify` through `checking` → `securing` → `live`.

Note: `TODO(v0.2)` comments still remain on the client-side helpers `buildPlan()` in
`features/connect/machine.ts` and `previewRecords()` in `features/connect/catalog.ts`.

## Plain-language rule

On `/connect`, the words DNS, CNAME, TXT and nameserver appear only inside "Show details"
(`features/connect/details.tsx`). Keep it that way when editing copy.
