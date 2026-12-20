# One TypeScript core shared by every surface

The web app, CLI and MCP server all call one TypeScript library (`@rishicds/namewire-core`) rather than each surface having its own logic, and the CLI is TypeScript too, distributed with `npx`. We considered a Go or Rust CLI for a single fast binary, but the web app is Next.js, so a native CLI would mean either two copies of the plan engine and every provider plugin, or a native core reached through napi/WASM. Both double the cost of the thing community contributors add most: plugins. Startup time is not a bottleneck for a command that waits on DNS; if it ever is, the TS CLI can be compiled to a single binary (`bun build --compile`, Node SEA) without changing the architecture.

## Consequences

- `@rishicds/namewire-core`'s main entry must stay browser-safe (no `node:` imports). Node-only adapters live behind `@rishicds/namewire-core/node`.
- A plugin is written once and works in all three surfaces.
