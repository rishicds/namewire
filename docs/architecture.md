# Architecture

namewire is one engine with three ways in. This page explains the layers, the seams between them, and the path every command takes. Words in **bold** are defined in [CONTEXT.md](../CONTEXT.md).

## Three layers

```mermaid
flowchart TB
  subgraph presentation["1 · Surfaces (presentation)"]
    web["apps/web<br/>Next.js guided flow"]
    cli["packages/cli<br/>npx namewire"]
    mcp["packages/mcp<br/>MCP tools"]
  end
  subgraph core["2 · Engine (@rishicds/namewire-core)"]
    app["app/ — use cases<br/>createKit: plan · apply · verify · status · doctor"]
    domain["domain/ — pure rules<br/>records · diff · validation · paste parser · errors"]
    ports["ports.ts — seams<br/>Provider · Target · Store · DnsLookup"]
  end
  subgraph infra["3 · Adapters (infrastructure)"]
    providers["packages/providers/*<br/>Cloudflare · Porkbun · Spaceship"]
    targets["packages/targets/*<br/>Vercel · Netlify · Fly · Server"]
    stores["core/adapters<br/>file store · memory store · node DNS · HTTP client"]
  end
  web & cli & mcp --> app
  app --> domain
  app --> ports
  providers & targets & stores -. implement .-> ports
```

| Layer | Lives in | Knows about | Never knows about |
| --- | --- | --- | --- |
| Surfaces | `apps/web`, `packages/cli`, `packages/mcp` | The `Kit` interface, how to ask the user | HTTP APIs of any provider, record diffing |
| Engine | `packages/core/src/{app,domain}` | Records, plans, ownership, the ports | Which concrete provider or target exists, prompts, React |
| Adapters | `packages/providers/*`, `packages/targets/*`, `packages/core/src/adapters` | One external system each | Other adapters, the user |

The **composition root** (the one place that picks concrete adapters) is `packages/cli/src/runtime.ts` for the CLI and MCP server. The web app will have its own once accounts land.

### Rules that keep the layers honest

- `domain/` is pure: no I/O, no `node:` imports, no clock. Everything in it is unit-tested with plain values.
- `@rishicds/namewire-core`'s main entry is browser-safe, so the web app renders plans with the same code as the CLI. Node adapters are exported from `@rishicds/namewire-core/node`.
- Adapters only talk HTTP through `createHttpClient` (retry/backoff, zod-validated responses, errors mapped to namewire codes).
- Surfaces never build `Change` objects themselves. They call `kit.plan`, show the plan, and call `kit.apply(planId)`.

## The deep module: `Kit`

`createKit(deps)` is the engine's whole interface: a handful of methods hiding detection of the right zone, live reads, validation, the ownership-aware diff, stale-plan protection, snapshots, the lockfile and authoritative verification.

```ts
const kit = createKit({ providers, targets, store, dns })

const plan = await kit.plan({ domain: 'app.rishipaul.com', target: { id: 'vercel', project: 'myproject' } })
// show it, get a yes…
const { followUp } = await kit.apply(plan.id)
await kit.verify('app.rishipaul.com', { onStep })
```

## Seams

Each port has at least two adapters, so each is a real seam (one adapter would be a hypothetical one):

| Port | Real adapters | Test adapter |
| --- | --- | --- |
| `Provider` | Cloudflare, Porkbun, Spaceship | `memoryProvider` |
| `Target` | Vercel, Netlify, Fly, Server | `fakeTarget` |
| `Store` | `fileStore` (lockfile + `~/.namewire`) | `memoryStore` |
| `DnsLookup` | `nodeDns` (queries authoritative nameservers directly) | `fakeDns` |

The test adapters ship in `@rishicds/namewire-core/testing` so plugin authors test against the same fakes.

## One path for every command

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant S as Surface (web · CLI · MCP)
  participant K as Kit
  participant T as Target
  participant P as Provider
  U->>S: connect
  S->>S: Detect (fixed rules over repo files)
  S->>K: plan(domain, target)
  K->>T: inspect (read-only)
  K->>P: listRecords (live)
  K->>K: validate · diff vs lockfile · hash live records
  K-->>S: Plan (id, changes, warnings)
  S->>U: show plan in plain words
  U->>S: yes
  S->>K: apply(planId)
  K->>P: re-read, refuse if stale
  K->>K: snapshot whole zone
  K->>T: attach (if needed)
  K->>P: applyChanges
  K->>K: write lockfile
  K->>T: detach the old project (disconnect, or a move once Verify says live)
  K-->>S: outcome (+ follow-up plan if the target asks for an ownership record)
  S->>K: verify
  K->>P: ask the zone's own nameservers
  K->>T: certificate status
  K-->>S: Checking → Securing → Live
```

An already-correct domain takes the same path: the plan has zero changes, apply only writes the lockfile (adopt).

## Safety model in code

| Promise | Where it is enforced |
| --- | --- |
| Show the plan, then wait for yes | Only `kit.apply(planId)` writes; surfaces gate it (`confirmAndApply` in the CLI, `destructiveHint` in MCP) |
| Never touch hand-made records | `diffRecords` only updates/deletes managed records, plus pointing records at the connected name (flagged as takeovers) |
| Never apply a plan built on old data | `Plan.liveHash` over the plan's `scope`; `apply` re-reads and throws `STALE_PLAN` |
| Undo anything | `apply` saves a snapshot first; `planRestore` diffs it back through the normal plan flow |
| Don't fight CAA | `checkCaa` runs while planning and stops with the record to add |
| Don't trust cached DNS | `recordsAnswer` asks the zone's authoritative servers directly |
| Never take a domain from another project | `Target.inspect().ownedBy` → `CONFLICT` |

## Where to add things

| You want to… | Go to |
| --- | --- |
| Support a new registrar or DNS host | A new package in `packages/providers/` ([guide](./writing-a-plugin.md)) |
| Support a new deploy platform | A new package in `packages/targets/` ([guide](./writing-a-plugin.md)) |
| Change what counts as a safe plan | `packages/core/src/domain/plan.ts` and `rules.ts`, with tests |
| Add a CLI command | `packages/cli/src/commands/`, registered in `bin.ts` |
| Add an MCP tool | `packages/mcp/src/index.ts` (read-only tools only, unless the PRD changes) |
| Change the website or design system | `apps/web` ([its README](../apps/web/README.md)) |
