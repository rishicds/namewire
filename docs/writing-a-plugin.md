# Writing a plugin

A plugin teaches namewire one new **Provider** (where DNS lives) or **Target** (where a site runs). It is a small npm package that default-exports a definition. The best references are the built-in ones: `packages/providers/cloudflare` (per-record writes) and `packages/targets/vercel` (attach + verification records).

## 1. Scaffold

```bash
cp -r packages/providers/cloudflare packages/providers/<id>   # or packages/targets/vercel
```

Rename the package to `@rishicds/namewire-provider-<id>` (or `target-<id>`), clear `src/` and `test/`, and run `pnpm install`.

## 2. Implement the port

Read `packages/core/src/ports.ts` first: the interface there is the contract, including the comments.

```ts
import { createHttpClient, defineProvider, NamewireError } from '@rishicds/namewire-core'
import { z } from 'zod'

export const example = defineProvider({
  id: 'example',
  name: 'Example DNS',
  tokenUrl: 'https://example.com/account/api', // deep link to the exact page
  scopes: ['DNS: read and write'],             // the narrowest permissions, shown at login
  credentials: [{ key: 'token', label: 'API token', secret: true, env: 'EXAMPLE_API_TOKEN' }],
  create: ({ token }) => {
    const http = createHttpClient({ service: 'Example DNS', baseUrl: 'https://api.example.com', headers: { authorization: `Bearer ${token}` } })
    return {
      id: 'example',
      capabilities: { register: false, dns: true, nameservers: false, dryRun: false, apexFlattening: false, minTtl: 300 },
      listDomains: async () => (await http('/zones', z.object({ zones: z.array(z.object({ name: z.string() })) }))).zones,
      listRecords: async (zone) => { /* map to { name (FQDN), type, content, ttl, id } */ },
      applyChanges: async (zone, changes) => { /* in order: deletes, updates, creates */ },
      getNameservers: async (zone) => { /* … */ },
    }
  },
})
export default example
```

Rules:

- **Map names to lower-case FQDNs** with `fqdn()` / `relativeName()` from core. Never let a provider's `@` or relative name leak out.
- **Map every error** to a `NamewireError` code with a plain-English `fix` (use `mapError` in `createHttpClient`). "Turn on API access for this domain in Settings → API" beats "403".
- **Whole-zone providers** (the API replaces the full record set): read, merge, snapshot, write, re-read and compare. If the first read fails or is empty, throw instead of writing.
- **Never bypass provider safety switches** (`force`, `overwrite=true`).
- **Targets:** `inspect` must be read-only; it runs before the user says yes. Return `warnings` from it for caveats every plan must show (the server target's static-IP warning). Implement the optional `detach(project, domain)` if the platform can remove a domain, so `disconnect` and `move` can offer it as a plan step; treat "already gone" (404) as done. Leave it out when there is nothing to remove.

## 3. Test it

```ts
import { runProviderContract } from '@rishicds/namewire-core/testing'

describe.skipIf(!process.env.NAMEWIRE_LIVE_EXAMPLE_TOKEN)('live contract', () => {
  it('round-trips records', () => runProviderContract(example.create({ token: process.env.NAMEWIRE_LIVE_EXAMPLE_TOKEN! }), process.env.NAMEWIRE_LIVE_EXAMPLE_ZONE!))
})
```

Also add unit tests with a fake `fetch` for record mapping, paging, write payloads and error mapping. CI runs those on every PR; the live contract runs nightly against throwaway zones.

## 4. Ship it

- **In this repo:** add it to `BUILTIN_PLUGINS` in `packages/cli/src/runtime.ts`, add a row to the README's coverage table, add a changeset (`pnpm changeset`).
- **As your own package:** publish it, then users list it in `domains.config.ts`:

  ```ts
  export default { plugins: ['namewire-provider-example'] }
  ```
