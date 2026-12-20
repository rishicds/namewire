# @rishicds/namewire-core

The engine behind every namewire surface (web app, CLI, MCP server): the record model, the ownership-aware plan engine, validation, the lockfile, snapshots and authoritative verification. See the [architecture guide](../../docs/architecture.md).

```ts
import { createKit } from '@rishicds/namewire-core'
import { fileStore, nodeDns } from '@rishicds/namewire-core/node'
import cloudflare from '@rishicds/namewire-provider-cloudflare'
import vercel from '@rishicds/namewire-target-vercel'

const kit = createKit({
  providers: [cloudflare.create({ token: process.env.CLOUDFLARE_API_TOKEN! })],
  targets: { vercel: vercel.create({ token: process.env.VERCEL_TOKEN! }) },
  store: fileStore(),
  dns: nodeDns(),
})

const plan = await kit.plan({ domain: 'app.example.com', target: { id: 'vercel', project: 'my-app' } })
// …show it to a human and get a yes…
const { followUp, detachError } = await kit.apply(plan.id) // refuses a stale plan; snapshots first
await kit.verify(plan.domain, { onStep: (step, state) => console.log(step, state) })
```

| Entry                    | What                                                                               | Runs in           |
| ------------------------ | ---------------------------------------------------------------------------------- | ----------------- |
| `@rishicds/namewire-core`         | Kit, records, plans, rules, paste parser, errors, ports, HTTP client, memory store | Node and browsers |
| `@rishicds/namewire-core/node`    | `fileStore` (lockfile + `~/.namewire`), `nodeDns`                                  | Node              |
| `@rishicds/namewire-core/testing` | `memoryProvider`, `fakeTarget`, `fakeDns`, `memoryStore`, `runProviderContract`    | Tests             |

Writing a provider or target? Start with [docs/writing-a-plugin.md](../../docs/writing-a-plugin.md).
