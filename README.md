<div align="center">

<h1>namewire</h1>

<h3>Point any domain at any site. One yes.</h3>

<p>For people who have never heard of DNS, and for developers who live in the terminal.<br/>
One engine behind a web app, a CLI and an MCP server.</p>

<p>
<a href="#quickstart"><img alt="Quickstart" src="https://img.shields.io/badge/quickstart-2_min-0ea5e9?style=flat-square"></a>
<a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-22c55e?style=flat-square"></a>
<img alt="Node 22+" src="https://img.shields.io/badge/node-%E2%89%A522-339933?style=flat-square&logo=node.js&logoColor=white">
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white">
<img alt="MCP" src="https://img.shields.io/badge/MCP-2026--07--28-8b5cf6?style=flat-square">
<a href="./CONTRIBUTING.md"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-f97316?style=flat-square"></a>
</p>

<p><a href="#quickstart">Quickstart</a> · <a href="#how-it-works">How it works</a> · <a href="#coverage">Coverage</a> · <a href="./docs/architecture.md">Architecture</a> · <a href="./CONTRIBUTING.md">Contributing</a></p>

</div>

```console
$ npx namewire connect
◇  Found a Vercel project myproject (.vercel/project.json)
◇  Which domain should point at it?  myproject.rishipaul.com
│
◇  Plan ──────────────────────────────────────────────────╮
│  Point myproject.rishipaul.com at your Vercel site.      │
│  Adds myproject.rishipaul.com to myproject on Vercel.    │
│  Nothing else on the domain changes.                     │
│                                                          │
│  ↗ attach myproject.rishipaul.com to myproject on Vercel │
│  + CNAME myproject.rishipaul.com → 4f2a.vercel-dns-017.com│
│                                                          │
│  create 1 · update 0 · delete 0 · at Cloudflare          │
├──────────────────────────────────────────────────────────╯
◇  Apply this plan?  Yes
◇  Applied. Snapshot saved for undo.
◇  Live → https://myproject.rishipaul.com
```

## Why

Connecting a domain means juggling three dashboards: the **registrar** (GoDaddy, Namecheap, Porkbun), the **DNS host** (often the same, sometimes Cloudflare) and the **deploy platform** (Vercel, Fly, a VPS). Each has its own record rules, verification steps and API. Existing tools cover one provider, or only live inside one platform's product.

namewire is for the person: any registrar, any host, sites that are already live, moves between hosts, a free CLI, and an AI-agent interface.

- **One flow** across registrars, DNS hosts and deploy targets
- **Plain language.** You see "Point shop.com at your Lovable site", never "add a CNAME" (unless you open details)
- **Adopts live sites with zero changes.** Already set up by hand? It records what is there and writes nothing
- **Never breaks a working site.** Every change is shown first and needs a yes, snapshotted, and undoable
- **No accounts yet?** It recommends a registrar, sends you to sign up, and picks up where you left off
- **Works without AI.** Detection is fixed rules; the MCP server is an optional extra door

## Three doors, one engine

| | For | Start with |
| --- | --- | --- |
| 🌐 **Web app** | Anyone. Sign in, pick your site, pick or buy a domain, click Connect | `pnpm dev:web` (hosted version coming) |
| ⌨️ **CLI** | Developers. Interactive prompts, or `--yes --json` for scripts | `npx namewire connect` |
| 🤖 **MCP server** | AI agents (Claude Code, Cursor…). Plans need your yes before they apply | `npx namewire mcp` |

## Quickstart

> [!NOTE]
> Pre-release: not on npm yet. Until the first release, run it from a clone: `pnpm install && pnpm namewire connect`.

**Once per machine**

```bash
npx namewire login              # connect your DNS provider (Cloudflare, Porkbun, GoDaddy, Route 53…) and Vercel/Netlify/Fly/Render/Railway (keys stay in your OS keychain)
npx namewire set-base rishipaul.com   # optional: new projects get <project>.rishipaul.com
```

**In any deployed project**

```bash
npx namewire connect            # detect → pick domain → plan → yes → apply → live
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
4. **Apply** after you type yes: re-check nothing changed since planning, snapshot the zone, attach, write.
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
| Anything went wrong | `namewire undo` restores the pre-apply snapshot through the same plan-and-confirm flow |
| Keys | OS keychain (CLI) · narrowest scopes each provider offers · never sent to our servers |

## Coverage

**DNS providers**

| Provider | DNS | Status |
| --- | :---: | --- |
| Cloudflare | ✅ | v1 |
| Porkbun | ✅ | v1 |
| Spaceship | ✅ | v1 |
| GoDaddy | ✅ | available now |
| Namecheap | ✅ | available now |
| Hostinger | ✅ | available now |
| AWS Route 53 | ✅ | available now |
| Google Cloud DNS | ✅ | available now |
| Azure DNS | ✅ | available now |
| Namify | ✅ | available now (partner API key; not yet tested against a live account) |
| Name.com · NameSilo · DigitalOcean | — | v1.1, [help wanted](./CONTRIBUTING.md#add-a-provider-or-target) |
| Gandi · IONOS · Dynadot | — | v1.2 |

**Deploy targets**

| Target | How | Status |
| --- | --- | --- |
| Vercel (and v0) | Domain API, fully automatic | v1 |
| Netlify | Domain API, fully automatic | v1 |
| Fly.io | Certificates API, fully automatic | v1 |
| Render | Custom domains API, fully automatic | available now |
| Railway | GraphQL API, fully automatic (a second short plan adds the records Railway names after attaching) | available now |
| Any server / VPS | A/AAAA to its IP, plus a Caddy or certbot snippet | v1 |
| Lovable · Bolt · Framer · Webflow | Paste-records mode | v1 (CLI `--records`, web app) |
| Cloudflare Pages · DigitalOcean · Firebase · Amplify | — | planned |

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
pnpm test          # unit tests, no network
pnpm typecheck
pnpm dev:web       # the website on http://localhost:3000
pnpm namewire --help   # run the CLI from source
```

## Roadmap

| Release | Ships |
| --- | --- |
| **v0.1** | `core` + `cli` (`login`, `connect`, `status`), Cloudflare + Vercel |
| v0.2 | Web app beta: Google sign-in, Cloudflare and Vercel OAuth, guided manual mode, paste-records for Lovable and Bolt |
| v1.0 | Adopt flow, `disconnect`, `doctor`; Porkbun, Spaceship; Netlify, Fly, Render, Railway, servers |
| v1.1 | `move`, MCP server; GoDaddy, Namecheap, Hostinger, Name.com, NameSilo, DigitalOcean |
| v1.2 | Route 53, Gandi, IONOS, Dynadot, cloud DNS; plugin template |
| v2 | Domain Connect templates with Cloudflare and GoDaddy |

## License

[MIT](./LICENSE)
