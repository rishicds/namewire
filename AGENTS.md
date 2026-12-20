# AGENTS.md

namewire connects domains to deployed sites. It edits people's live DNS, so every write goes through a plan the user approves. Read [CONTEXT.md](./CONTEXT.md) before naming anything: use its terms (**Plan**, **Target**, **Provider**, **Managed record**…) exactly.

## Commands

```bash
pnpm install
pnpm test                 # vitest, all packages, no network; must stay green
pnpm typecheck            # tsc in every package
pnpm lint                 # biome; `pnpm format` autofixes
pnpm namewire <cmd>      # run the CLI from source
pnpm --filter @rishicds/namewire-web build   # website; run after touching apps/web
```

Packages import each other's TypeScript source via the `@namewire/source` condition: no build step between edits.

## Map

- `packages/core/src/domain/`: pure rules (records, diff, validation, paste parser, errors). No I/O, no `node:` imports.
- `packages/core/src/app/kit.ts`: the engine's whole interface (`createKit`). Surfaces call only this.
- `packages/core/src/ports.ts`: the seams (`Provider`, `Target`, `Store`, `DnsLookup`) and the plugin contract.
- `packages/providers/*`, `packages/targets/*`: one adapter package each.
- `packages/cli/src/runtime.ts`: the composition root (the only place that lists concrete plugins).
- `packages/mcp/src/index.ts`: MCP tools, thin calls into the kit.
- `apps/web/`: Next.js site + design system (`src/design-system`) + connect wizard (`src/features/connect`).

Layer rule: surfaces → `app` → `domain`/`ports`; adapters implement `ports`. Nothing in `core` imports a concrete adapter, prompt library or React.

## Guardrails

These keep users' sites up. Treat each as a hard requirement:

- DNS changes only through `kit.apply(planId)`. To change what gets written, change how plans are built (`domain/plan.ts`), with tests.
- Updates and deletes touch only managed records, plus pointing records at the connected name, which the plan flags as takeovers.
- Code that runs while planning (`Target.inspect`, `Provider.listRecords`, `validateChanges`) is read-only.
- Keep provider safety switches on: send `force:false`/`overwrite:false`, and give whole-zone writes read-merge-verify.
- MCP tools stay limited to detect, plan, apply-by-ID, status and availability.
- `@rishicds/namewire-core`'s main entry stays browser-safe; Node-only code goes in `src/adapters/` and is exported from `src/node.ts`.
- Map provider errors to a `NamewireError` code with a plain-English `fix`.

## Working style

- Write the failing test first. `@rishicds/namewire-core/testing` has `memoryProvider`, `fakeTarget`, `fakeDns` and `memoryStore`; most engine behaviour can be reproduced with them in a few lines.
- Verify provider and platform API shapes against their official docs before writing a schema; the PRD's "Sources" section links them. Write down what you could not verify in the PR.
- Prefer deepening an existing module over adding a new one. One adapter = no new interface.
- User-facing copy uses outcome words; record types and hosts appear only in "details" views and CLI plan lines.
- Add a changeset (`pnpm changeset`) for user-visible changes.

## Done means

`pnpm test`, `pnpm typecheck` and `pnpm lint` pass; new behaviour has a test that fails without it; docs that describe the changed behaviour (README tables, plugin README, CONTEXT.md terms) are updated in the same change.
