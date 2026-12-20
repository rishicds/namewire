# @rishicds/namewire-mcp

namewire's engine as MCP tools, for AI agents. Usually run through the CLI:

```json
{ "mcpServers": { "namewire": { "command": "npx", "args": ["namewire", "mcp"] } } }
```

| Tool                 |           Writes?            | What it does                                                          |
| -------------------- | :--------------------------: | --------------------------------------------------------------------- |
| `detect_project`     |              No              | Where the project in a folder is deployed                             |
| `plan_connect`       |              No              | A plan ID plus the exact changes, to show the user                    |
| `apply_plan`         | **Yes** (marked destructive) | Applies an approved plan by ID; refused if DNS changed since planning |
| `status`             |              No              | DNS, HTTPS, drift and expiry for managed domains                      |
| `check_availability` |              No              | Is a name available, roughly what it costs                            |

Nameserver changes, transfers, migrations and registration are never exposed. Errors come back as tool results with the same code and plain-English fix the CLI prints.

Embedding it: `startMcpServer({ kit, targetPlugins, cwd, version })` serves stdio; `createServer(...)` returns the `McpServer` for other transports.

Usage count: when `apply_plan` finishes a connect, the server sends one anonymous ping (`{"via":"mcp"}`, no domain or ID). `NAMEWIRE_TELEMETRY=0` or `DO_NOT_TRACK=1` in the server's environment turns it off.
