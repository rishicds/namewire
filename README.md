<div align="center">

<a href="https://namewire.rishipaul.com"><img src="./docs/media/banner.png" alt="namewire: point any domain at any site" width="820"></a>

<h3>Point any domain at any site. See the plan, say yes, you're live.</h3>

<p>For people who have never heard of DNS, and for developers who live in the terminal.<br/>
One engine behind a CLI, an MCP server and a web app.</p>

<p>
<a href="https://www.npmjs.com/package/namewire"><img alt="npm" src="https://img.shields.io/npm/v/namewire?style=flat-square&color=cb3837&logo=npm&logoColor=white"></a>
<a href="https://github.com/rishicds/namewire/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/rishicds/namewire/ci.yml?branch=main&style=flat-square&label=CI"></a>
<a href="https://github.com/rishicds/namewire/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/rishicds/namewire?style=flat-square&color=eab308&logo=github"></a>
<a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-22c55e?style=flat-square"></a>
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white">
<img alt="MCP" src="https://img.shields.io/badge/MCP-server-8b5cf6?style=flat-square">
<a href="./CONTRIBUTING.md"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-f97316?style=flat-square"></a>
</p>

<p>⭐ <b>If namewire saved you a trip to the DNS dashboard, <a href="https://github.com/rishicds/namewire">star it on GitHub</a>.</b> It’s free, and stars are how other people find it.</p>

<p><a href="https://www.producthunt.com/products/namewire?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-namewire" target="_blank" rel="noopener noreferrer"><img alt="namewire - Connect any domain to any site, with a plan you approve | Product Hunt" width="250" height="54" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1371974&amp;theme=light&amp;t=1797778815872"></a></p>

<p>
<a href="https://namewire.rishipaul.com"><b>Website</b></a> ·
<a href="#quickstart"><b>Quickstart</b></a> ·
<a href="https://namewire.rishipaul.com/docs"><b>Docs</b></a> ·
<a href="#coverage"><b>Coverage</b></a> ·
<a href="./CONTRIBUTING.md"><b>Contributing</b></a>
</p>

<img src="./docs/media/demo.gif" alt="namewire in a terminal: detect the project, show the plan, say yes, and the site goes live" width="820">

</div>

```bash
npx namewire connect
```

Or paste this into your coding agent:

```text
Connect my domain to this project's live site with namewire (https://namewire.rishipaul.com).

1. Run `npx -y namewire@latest connect --domain <my domain> --dry-run` here and show me the plan. Ask me for the domain if you don't know it.
2. Wait for my yes before anything changes.
3. Apply it with `npx -y namewire@latest connect --domain <my domain> --yes`, then check it with `npx -y namewire@latest status`.

If an account isn't linked yet, ask me to run `npx namewire login` in my own terminal. Never ask me to paste keys or tokens into this chat.
```

<div align="center">

<h4>WORKS WITH ANY CODING AGENT</h4>

<p>
<img src="./apps/web/public/agents/claude-code.svg" alt="Claude Code" title="Claude Code" width="28" height="28">&nbsp;&nbsp;<img src="./apps/web/public/agents/codex.svg" alt="Codex" title="Codex" width="28" height="28">&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/agents/cursor-dark.svg"><img src="./apps/web/public/agents/cursor-light.svg" alt="Cursor" title="Cursor" width="28" height="28"></picture>&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/agents/github-copilot-dark.svg"><img src="./apps/web/public/agents/github-copilot-light.svg" alt="GitHub Copilot" title="GitHub Copilot" width="28" height="28"></picture>&nbsp;&nbsp;<img src="./apps/web/public/agents/gemini-cli.svg" alt="Gemini CLI" title="Gemini CLI" width="28" height="28">&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/agents/windsurf-dark.svg"><img src="./apps/web/public/agents/windsurf-light.svg" alt="Windsurf" title="Windsurf" width="28" height="28"></picture>&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/agents/cline-dark.svg"><img src="./apps/web/public/agents/cline-light.svg" alt="Cline" title="Cline" width="28" height="28"></picture>&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/agents/roo-code-dark.svg"><img src="./apps/web/public/agents/roo-code-light.svg" alt="Roo Code" title="Roo Code" width="28" height="28"></picture>&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/agents/kilo-code-dark.svg"><img src="./apps/web/public/agents/kilo-code-light.svg" alt="Kilo Code" title="Kilo Code" width="28" height="28"></picture>&nbsp;&nbsp;<img src="./apps/web/public/agents/kiro.svg" alt="Kiro" title="Kiro" width="28" height="28">&nbsp;&nbsp;<img src="./apps/web/public/agents/amp.svg" alt="Amp" title="Amp" width="28" height="28">&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/agents/opencode-dark.svg"><img src="./apps/web/public/agents/opencode-light.svg" alt="OpenCode" title="OpenCode" width="28" height="28"></picture>&nbsp;&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="./apps/web/public/agents/goose-dark.svg"><img src="./apps/web/public/agents/goose-light.svg" alt="Goose" title="Goose" width="28" height="28"></picture>&nbsp;&nbsp;<img src="./apps/web/public/agents/trae.svg" alt="Trae" title="Trae" width="28" height="28">&nbsp;&nbsp;<img src="./apps/web/public/agents/antigravity.svg" alt="Antigravity" title="Antigravity" width="28" height="28">&nbsp;&nbsp;<img src="./apps/web/public/agents/junie.svg" alt="Junie" title="Junie" width="28" height="28">&nbsp;&nbsp;<img src="./apps/web/public/agents/qwen-code.svg" alt="Qwen Code" title="Qwen Code" width="28" height="28">
</p>

<p><sub>Claude Code · Codex · Cursor · GitHub Copilot · Gemini CLI · Windsurf · Cline · Roo Code · Kilo Code · Kiro · Amp · OpenCode · Goose · Trae · Antigravity · Junie · Qwen Code, and any other agent that can run a command or use MCP.</sub></p>

</div>

Either way, namewire finds your deployment, asks which domain you want, shows you **exactly** what it will change, and does nothing until you say yes. Then it writes the records, attaches the domain on your host and waits until the site answers over HTTPS.

## Watch it

<div align="center">
<a href="https://namewire.rishipaul.com/media/namewire-launch.mp4"><img src="./docs/media/video-poster.jpg" alt="Play the 24-second namewire launch video" width="720"></a>
<p><sub>▶ 24 seconds: from "still wiring domains by hand?" to live. <a href="https://namewire.rishipaul.com/media/namewire-launch.mp4">Play the video</a></sub></p>
</div>

## Why

Connecting a domain means juggling three dashboards: the **registrar** (GoDaddy, Namecheap, Porkbun), the **DNS host** (often the same, sometimes Cloudflare) and the **deploy platform** (Vercel, Fly, a VPS). Each has its own record rules, verification steps and API. Existing tools cover one provider, or only live inside one platform's product.

namewire is for the person: any registrar, any host, sites that are already live, moves between hosts, a free CLI, and an AI-agent interface.

- **One flow** across registrars, DNS hosts and deploy targets
- **Plain language.** You see "Point shop.com at your Lovable site", never "add a CNAME" (unless you open details)
- **Adopts live sites with zero changes.** Already set up by hand? It records what's there and writes nothing
- **Never breaks a working site.** Every change is shown first, needs a yes, is snapshotted, and can be undone
- **Least-privilege keys.** It tells you exactly which permissions to grant, and keeps keys in your OS keychain
- **Works without AI.** Detection is fixed rules; the MCP server is an optional extra door

## A real run

namewire put its own website on its own domain. This is the real output, trimmed:

```console
$ npx namewire connect
◇  Where does this site run?          Vercel
◇  Project name on the platform       web
◆  Vercel connected. Key saved in your OS keychain.
◇  Which domain should point at it?   namewire.rishipaul.com
◇  Where is your domain managed?      Cloudflare
◇  Key works. It can manage 1 domain.
◆  Cloudflare connected. Key saved in your OS keychain.
│
◇  Plan ─────────────────────────────────────────────────────────────────╮
│  Point namewire.rishipaul.com at your Vercel site.                     │
│  Adds namewire.rishipaul.com to web on Vercel.                         │
│  Nothing else on the domain changes.                                   │
│                                                                        │
│  ↗ attach namewire.rishipaul.com to web on Vercel                      │
│  + CNAME namewire.rishipaul.com → 827be25a4bb0a909.vercel-dns-017.com  │
│                                                                        │
│  create 1 · update 0 · delete 0 · at Cloudflare · plan_8a755b68278a    │
├────────────────────────────────────────────────────────────────────────╯
◇  Apply this plan?  Yes
◇  Applied. Snapshot 2026-12-19T22-01-58-246Z saved for undo.
```

A few minutes later, [namewire.rishipaul.com](https://namewire.rishipaul.com) was live with a Let's Encrypt certificate. Read the full story: [I used namewire to put namewire on its own domain](https://www.rishipaul.com/blog/namewire-on-its-own-domain).

## Three doors, one engine

| | For | Start with |
| --- | --- | --- |
| ⌨️ **CLI** | Developers. Interactive prompts, or `--yes --json` for scripts | `npx namewire connect` |
| 🤖 **MCP server** | AI agents (Claude Code, Cursor…). Plans need your yes before they apply | `npx namewire mcp` |
| 🌐 **Web app** · *beta* | Anyone. Pick your site, pick or buy a domain, click Connect | [namewire.rishipaul.com/connect](https://namewire.rishipaul.com/connect): sign in with Google or an emailed code |

<table>
<tr>
<td width="62%"><img src="./docs/media/hero-desktop.png" alt="The namewire website: Point any domain at any site"></td>
<td width="38%" rowspan="2"><img src="./docs/media/mobile.png" alt="The namewire website and connect wizard on a phone"></td>
</tr>
<tr>
<td><img src="./docs/media/wizard.png" alt="The connect wizard: pick where your site runs, from Vercel, Netlify, Lovable, Bolt, Framer, Fly.io, a server or somewhere else"></td>
</tr>
</table>

## Quickstart

**Install** (Node 22+). No install needed with `npx`, or add it globally:

```bash
npm i -g namewire     # then just: namewire connect
```

**Once per machine**

```bash
npx namewire login                    # connect your DNS provider and your host (keys stay in your OS keychain)
npx namewire set-base rishipaul.com   # optional: new projects get <project>.rishipaul.com
```

**In any deployed project**

```bash
npx namewire connect                  # detect → pick domain → plan → yes → apply → live
npx namewire status                   # pointing right? HTTPS valid? drifted? expiring?
```

**Already live on a domain you set up by hand?** Same command. The plan says `No changes. Adopting shop.com.` and only writes `namewire.lock`.

**Using a site builder without a domain API** (Lovable, Bolt, Framer)? Add the domain in the builder, copy the records it shows into a file, and:

```bash
npx namewire connect --domain rishipaul.com --records records.txt
```

### Commands

| Command | What it does |
| --- | --- |
| `login [service]` | Add and test keys for registrars, DNS hosts and platforms. `--env` stores them in `./.env` instead, which every command loads (variables already set in the environment win) |
| `set-base <domain>` | Default domain; new projects get `<project>.<domain>` |
| `connect` | Detect, pick a domain, plan, apply, verify. Adopts domains already connected |
| `status [domain]` | Connected? HTTPS valid? Anything drifted? When does it expire? |
| `move --to <target>` | Move a domain to a new deploy target; the old project lets go once the new site is live |
| `disconnect [domain]` | Remove only the records namewire created, then detach the domain from its Vercel, Netlify, Fly, Render or Railway project |
| `undo [domain]` | Restore the snapshot taken before the last apply |
| `doctor` | Check every key, API opt-in and allow-list, with a fix for each problem |
| `mcp` | Run the MCP server on stdio |

**Flags for scripts:** `--domain`, `--target`, `--project`, `--ip`, `--provider`, `--yes`, `--json`, `--dry-run`.
**Exit codes:** `0` done · `1` error · `2` the plan has changes (with `--dry-run`) or drift was found (`status`).

After each interactive run the CLI prints one line asking for a GitHub star (on stderr, never with `--json` or in CI). `NAMEWIRE_NO_PROMO=1` turns it off.

**Usage count.** When a connect finishes, the CLI and MCP server send one anonymous ping, `{"via":"cli"}` or `{"via":"mcp"}`, to `namewire.rishipaul.com/api/count`, so we know how many domains namewire has connected. No domain, record, IP or machine ID is sent or stored. It is on by default; `NAMEWIRE_TELEMETRY=0` (or `DO_NOT_TRACK=1`) turns it off. The running total is public at [/api/count](https://namewire.rishipaul.com/api/count).

**Update notice.** Once a day the CLI asks the npm registry for the newest version and, if there is one, says so after the command. `NO_UPDATE_NOTIFIER=1` turns it off.

### MCP

Add to `.mcp.json` (Claude Code) or your client's config:

```json
{
  "mcpServers": {
    "namewire": { "command": "npx", "args": ["namewire", "mcp"] }
  }
}
```

Tools: `detect_project`, `plan_connect`, `apply_plan` (marked destructive, so your client asks you first), `status`, `check_availability`. Nameserver changes, transfers, migrations and registration are **never** exposed to agents.

## How it works

Every command runs the same five steps, so new and already-connected domains share one code path.

```mermaid
flowchart LR
  A[Detect<br/><sub>repo files, fixed rules</sub>] --> B[Discover<br/><sub>live platform + DNS</sub>]
  B --> C[Plan<br/><sub>diff vs. what you own</sub>]
  C --> D{You say yes?}
  D -- no --> X[Nothing changes]
  D -- yes --> E[Apply<br/><sub>snapshot first</sub>]
  E --> F[Verify<br/><sub>authoritative DNS → HTTPS</sub>]
```

1. **Detect** the deploy target and project from files in the repo (`.vercel/project.json`, `fly.toml`, `netlify.toml`, `render.yaml`, `railway.json`…). Asks when unsure.
2. **Discover** what is live now, at the platform and the DNS host.
3. **Plan** the exact changes, Terraform-style (`+ CNAME app → …`), validated against DNS rules (no CNAME beside other records, apex flattening, CAA, provider TTL minimums).
4. **Apply** after you say yes: re-check nothing changed since planning, snapshot the zone, attach, write.
5. **Verify** by asking the domain's **authoritative** nameservers (not a cached resolver), then the platform's certificate, then HTTPS.

### Safety rules

| Situation | What namewire does |
| --- | --- |
| Domain already correct | Adopts it with zero DNS changes |
| Records you added by hand (MX, TXT, other subdomains) | Never touched. Only records in `namewire.lock` are managed |
| Replacing a record namewire didn't create at the name you're connecting | Allowed, and called out in the plan |
| DNS changed between plan and apply | Refuses (`STALE_PLAN`) and asks you to re-plan |
| Domain attached to another project | Stops and asks. Never takes it over |
| CAA record blocks the certificate | Stops before apply and shows the record to add |
| Root domain needs a CNAME the DNS host can't serve (GoDaddy + Railway, Render, Vercel…) | Connects `www` and forwards the root to it with a 301, if the host can forward. Shown in the plan; undone like everything else |
| Anything went wrong | `namewire undo` restores the pre-apply snapshot through the same plan-and-confirm flow |
| Keys | OS keychain (CLI) · narrowest scopes each provider offers · never sent to our servers |

## Coverage

<p align="center">
<img alt="Cloudflare" src="https://cdn.simpleicons.org/cloudflare/F38020" height="28">&nbsp;&nbsp;
<img alt="Google Cloud" src="https://cdn.simpleicons.org/googlecloud/4285F4" height="28">&nbsp;&nbsp;
<img alt="GoDaddy" src="https://cdn.simpleicons.org/godaddy/1BDBDB" height="28">&nbsp;&nbsp;
<img alt="Namecheap" src="https://cdn.simpleicons.org/namecheap/DE3723" height="28">&nbsp;&nbsp;
<img alt="Hostinger" src="https://cdn.simpleicons.org/hostinger/673DE6" height="28">&nbsp;&nbsp;
<img alt="Porkbun" src="https://cdn.simpleicons.org/porkbun/EF7878" height="28">&nbsp;&nbsp;
<img alt="Vercel" src="https://cdn.simpleicons.org/vercel/888888" height="28">&nbsp;&nbsp;
<img alt="Netlify" src="https://cdn.simpleicons.org/netlify/00C7B7" height="28">&nbsp;&nbsp;
<img alt="Fly.io" src="https://cdn.simpleicons.org/flydotio/8B5CF6" height="28">&nbsp;&nbsp;
<img alt="Render" src="https://cdn.simpleicons.org/render/888888" height="28">&nbsp;&nbsp;
<img alt="Railway" src="https://cdn.simpleicons.org/railway/888888" height="28">
</p>

**DNS providers: 10 today**

| Provider | Status |
| --- | --- |
| Cloudflare · Porkbun · Spaceship | ✅ 0.1 |
| GoDaddy · Namecheap · Hostinger | ✅ 0.1 |
| AWS Route 53 · Google Cloud DNS · Azure DNS | ✅ 0.1 |
| Namify | ✅ 0.1 (partner API key; not yet tested against a live account) |
| Name.com · NameSilo · DigitalOcean | v1.1, [help wanted](./CONTRIBUTING.md#add-a-provider-or-target) |
| Gandi · IONOS · Dynadot | v1.2 |

**Deploy targets: 6 today, plus site builders**

| Target | How | Status |
| --- | --- | --- |
| Vercel (and v0) | Domain API, fully automatic | ✅ 0.1 |
| Netlify | Domain API, fully automatic | ✅ 0.1 |
| Fly.io | Certificates API, fully automatic | ✅ 0.1 |
| Render | Custom domains API, fully automatic | ✅ 0.1 |
| Railway | GraphQL API, fully automatic (a second short plan adds the records Railway names after attaching) | ✅ 0.1 |
| Any server / VPS | A/AAAA to its IP, plus a Caddy or certbot snippet | ✅ 0.1 |
| Lovable · Bolt · Framer · Webflow | Paste-records mode | ✅ 0.1 (CLI `--records`, web app) |
| Cloudflare Pages · DigitalOcean · Firebase · Amplify | | planned |

Missing yours? [Ask for it](https://github.com/rishicds/namewire/issues/new?template=provider.yml), or add it: a provider is usually one small package ([guide](./docs/writing-a-plugin.md)).

## Packages

Everything is on npm. Most people only need the CLI.

| Package | What it is |
| --- | --- |
| [`namewire`](https://www.npmjs.com/package/namewire) | The CLI and MCP server (`npx namewire`) |
| [`@rishicds/namewire-core`](https://www.npmjs.com/package/@rishicds/namewire-core) | The engine: record model, plan builder, lockfile, verify. Browser-safe main entry |
| [`@rishicds/namewire-mcp`](https://www.npmjs.com/package/@rishicds/namewire-mcp) | MCP tools over the same engine |
| `@rishicds/namewire-provider-*` | One package per DNS provider: `cloudflare`, `aws`, `gcp`, `azure`, `godaddy`, `namecheap`, `hostinger`, `porkbun`, `spaceship`, `namify` |
| `@rishicds/namewire-target-*` | One package per deploy target: `vercel`, `netlify`, `fly`, `render`, `railway`, `server` |

## Repository

```text
packages/
  core/                 @rishicds/namewire-core: record model, plan engine, lockfile, verify (browser-safe main entry)
  providers/<id>/       one package per DNS provider
  targets/<id>/         one package per deploy target
  cli/                  the `namewire` binary (composition root: src/runtime.ts)
  mcp/                  MCP tools over the same core
apps/
  web/                  Next.js site, design system, theme system and the guided connect flow
docs/                   architecture, plugin guide, ADRs
CONTEXT.md              the project's glossary: read it before naming things
```

Read [docs/architecture.md](./docs/architecture.md) for the three layers, the seams and the safety model in code.

## Contributing

Humans: start with [CONTRIBUTING.md](./CONTRIBUTING.md). Agents: [AGENTS.md](./AGENTS.md). The most wanted contribution is a new provider or target, which is usually one small package ([guide](./docs/writing-a-plugin.md)).

```bash
pnpm install
pnpm test              # unit tests, no network
pnpm typecheck
pnpm dev:web           # the website on http://localhost:3000
pnpm namewire --help   # run the CLI from source
```

Questions and ideas go in [Discussions](https://github.com/rishicds/namewire/discussions).

## Roadmap

| Release | Ships |
| --- | --- |
| **0.1** (out now) | CLI and MCP server · `connect`, `status`, `move`, `disconnect`, `undo`, `doctor`, `set-base` · 10 DNS providers · Vercel, Netlify, Fly, Render, Railway, servers · paste-records for site builders |
| 0.2 | Web app beta: Google and email-code sign-in, encrypted linked accounts, real plans from live settings, step-by-step mode. Next: Cloudflare and Vercel OAuth, “it’s live” emails |
| v1.1 | Name.com, NameSilo, DigitalOcean |
| v1.2 | Gandi, IONOS, Dynadot; plugin template |
| v2 | Domain Connect templates with Cloudflare and GoDaddy |

## Support

If namewire saved you a dashboard tab or two, ⭐ [star the repo](https://github.com/rishicds/namewire) so others can find it, or [sponsor the work](https://github.com/sponsors/rishicds).

## License

[MIT](./LICENSE) · Made by [Rishi](https://rishipaul.com)
