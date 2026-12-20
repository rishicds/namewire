# Contributing to namewire

Thanks for helping. namewire touches people's live domains, so the bar is: **every change is shown first, and nothing breaks a working site.** Everything below follows from that.

> Using an AI coding agent? Point it at [AGENTS.md](./AGENTS.md). The rules are the same; that file is written for agents.

## Setup

You need Node 22+ (26 recommended, see `.nvmrc`) and pnpm (`npm i -g pnpm`).

```bash
git clone <your fork> && cd namewire
pnpm install
pnpm test        # every unit test, no network, ~2s
pnpm typecheck
pnpm lint        # Biome; `pnpm format` fixes most of it
```

Run things from source, no build needed:

```bash
pnpm namewire --help          # the CLI
pnpm dev:web                   # the website at http://localhost:3000
pnpm storybook                 # design-system components in Storybook at http://localhost:6006
```

Workspace packages resolve to their TypeScript source through the `@namewire/source` export condition, so editing core is picked up everywhere immediately.

## Find your way around

1. [CONTEXT.md](./CONTEXT.md): the glossary. Use its words in code, docs and issues (a **Plan** is not a "diff", a **Target** is not a "platform").
2. [docs/architecture.md](./docs/architecture.md): the three layers, the seams, and where each safety promise is enforced.
3. [docs/adr/](./docs/adr): decisions that look odd until you know why.

## Ways to contribute

### Add a provider or target

The most wanted contribution. Each one is a small package that implements one port. Follow [docs/writing-a-plugin.md](./docs/writing-a-plugin.md). Check the issues labelled `provider` / `target` first, and open one to say you're on it.

A plugin PR is ready when:

- [ ] record names map to lower-case FQDNs both ways (apex, relative names, trailing dots)
- [ ] every provider error maps to a `NamewireError` code with a plain-English fix
- [ ] unit tests with a fake `fetch` cover mapping, paging, write payloads and errors
- [ ] `runProviderContract` passes against a real throwaway zone (say so in the PR; maintainers run it nightly)
- [ ] the package README says where to create the key and exactly which permissions to tick
- [ ] it is added to `BUILTIN_PLUGINS` and the README coverage table, with a changeset

### Fix a bug

Write the failing test first (`packages/*/test`), then the fix. For engine bugs, the in-memory adapters in `@rishicds/namewire-core/testing` let you reproduce almost anything without a network.

### Improve the website or design system

See [apps/web/README.md](./apps/web/README.md): tokens, themes and components live in `apps/web/src/design-system`. Keep every theme at AA contrast and check reduced-motion. Each component has a `*.stories.tsx` beside it; run `pnpm storybook` and flip the Theme and Mode toolbar switches to check all of them, and add a story with every new component.

### Docs and guides

Provider dashboards change. If a screenshot or "where to click" step is wrong, a PR fixing it is very welcome.

## Rules that keep domains safe

These are review blockers:

1. **Only `kit.apply(planId)` writes.** No surface, command or tool changes DNS any other way.
2. **Never delete or update a record that isn't managed**, except pointing records at the name being connected, which the plan must flag.
3. **`inspect` and anything that runs while planning is read-only.**
4. **No provider safety bypasses** (`force`, `overwrite=true`, whole-zone writes without read-merge-verify).
5. **Narrowest scopes.** Ask users for the least access the provider allows.
6. **Plain language at the edges.** User-facing copy says outcomes ("Point shop.com at your site"); record details sit behind "details".
7. **Nothing for agents that agents shouldn't do.** MCP never gets nameserver changes, transfers, migrations or registration.

## Code style

- TypeScript strict, ESM, Biome formatting (single quotes, no semicolons).
- Small interfaces, deep implementations: prefer one function that hides a lot over many that pass through.
- Comments say *why* (a provider quirk, a safety reason), not *what*.
- Don't add a dependency for something a few lines can do; native `fetch`, `node:dns` and Web Crypto cover most needs.

## Pull requests

1. Branch from `main`. Keep PRs focused: one plugin or one fix.
2. `pnpm test && pnpm typecheck && pnpm lint` must pass.
3. Add a changeset for anything users will notice: `pnpm changeset`.
4. Fill in the PR template, including **how you tested against a real domain** when DNS behaviour changes.

## Releasing (maintainers)

Changesets opens a "Version packages" PR. Merging it publishes to npm with provenance from CI.

## Code of conduct

Be kind. See [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md). Security issues go through [SECURITY.md](./SECURITY.md), never public issues.
