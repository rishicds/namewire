# domainkit PRD

Dec 19, 2026 · @Rishi Paul

## Overview

**domainkit connects any domain to any website, for people who have never heard of DNS and for developers who live in the terminal.** Non-technical users use a web app: sign in, pick the site, pick or buy a domain, click Connect. Developers use the same engine through `npx domainkit connect` or an MCP server.

**The problem.** Connecting a domain means juggling three dashboards: the registrar (GoDaddy, Namecheap, Hostinger), the DNS host (often the same, sometimes Cloudflare) and the deploy platform (Vercel, AWS, a VPS). Each one has different record rules, verification steps and APIs. Existing tools cover one provider each, or only DNS, or only availability checks.

**Who it’s for.**

- **Non-technical builders:** people who made a site with Lovable, Bolt, v0, Framer or a hosting panel, and want it on their own domain. Many have no registrar account yet.
- **Indie developers and students** shipping many small projects onto one personal domain
- **Freelancers and agencies** wiring client domains to client deployments
- **Small teams** moving an app between hosts without downtime

**What makes it different.**

- One flow across registrars, DNS hosts and deploy targets
- Plain language: the user sees “Point shop.com at your Lovable site”, never “add a CNAME”
- Works for people with no accounts: it recommends a registrar, links to sign-up and picks up where they left off
- Works on new projects **and** sites that are already live
- Web app, CLI and MCP all share one core

**Competition.** Two things already make DNS one-click for some users:

- **Domain Connect**, an open standard (IETF draft) where a DNS provider applies a pre-approved template after the user signs in. Vercel, Cloudflare, GoDaddy, IONOS and NameSilo take part. Each service must onboard its templates with each DNS provider first.
- **Entri**, a paid embed that detects the user’s DNS provider, signs in and applies records for 60–70+ providers, falling back to manual steps. Lovable uses it. It sells to SaaS companies, starting around $2,988 a year for 600 connections.

domainkit’s gap: those tools are embedded inside one platform’s product. domainkit is for the person: any registrar, any host, existing setups, migrations, a free CLI, and an AI agent interface.

## User story

The user always starts the action. Nothing runs on push, in CI or in the background.

**Developers, once per machine**

```
npx domainkit login              # add registrar, DNS and platform keys (stored locally)
npx domainkit set-base rishipaul.com   # optional default domain for new projects
```

**Story A: a new project**

1. I build a project and deploy it to Vercel (or AWS, Fly, a VPS, anywhere).
2. In the project folder I run `npx domainkit connect`.
3. It finds the deployment, suggests `myproject.rishipaul.com`, and I accept or type another domain.
4. It shows a plan: “attach domain on Vercel, add 1 CNAME at Cloudflare”.
5. I confirm. It applies the plan, waits for DNS and the HTTPS certificate, and prints the live URL.

**Story B: a site already live on a domain**

1. My project has been on `shop.com` for a year, set up by hand.
2. I run `npx domainkit connect`.
3. It reads the platform, DNS and registrar and sees everything is already correct.
4. The plan says **“No changes. Adopting shop.com.”** It saves the current setup to config and lists the records it now manages in a local lockfile. Nothing is written to DNS.
5. Later I run `domainkit move --to aws` and it moves the domain with no downtime.

**Story C: a non-technical user with no accounts**

1. Priya built a bakery site in Lovable. She has no domain and has never heard of a registrar.
2. She opens domainkit.app and signs in with Google.
3. **“Where is your site?”** She picks Lovable from a grid of logos. Lovable has no public domain API, so domainkit shows two screenshots: open Domains in Lovable, add the domain, choose Set up manually, then paste the records Lovable shows into one box.
4. **“Do you have a domain?”** She taps No. domainkit checks names as she types and shows *priyasbakes.com is available, about $10/year*.
5. **“Buy it at Cloudflare”**, with one line on why (at-cost price, free DNS). The button opens Cloudflare’s sign-up in a new tab; she pays there, never inside domainkit.
6. Back in domainkit, she taps **Connect Cloudflare** and approves access on Cloudflare’s own consent screen.
7. domainkit shows: *“We’ll point priyasbakes.com at your Lovable site. Nothing else on the domain changes.”* She taps **Connect**.
8. A progress bar shows *Checking → Securing (HTTPS) → Live*, and an email arrives when the site is live.

If her registrar has no API, step 6 becomes a guided page: one record at a time, a copy button for each value, a screenshot of where to paste it at that registrar, and a live check that turns green when it’s right.

## Goals and non-goals

**Goals**

- From a deployed site to a live HTTPS domain in **one confirmation**, in the web app or the CLI
- A non-technical user finishes without seeing the words DNS, CNAME, TXT or nameserver unless they open “details”
- A user with no accounts is guided to sign up and returns to the same step
- Adopt an already-connected domain with **zero DNS changes** on the first run
- Never break a live site: every change is shown first and needs a yes
- The CLI works fully without AI and without the web app
- New registrars and deploy targets can be added as plugins by the community

**Non-goals (v1)**

- Running automatically on git push, in CI or on a schedule
- Selling domains, taking payments or hosting DNS ourselves: purchases happen at the user’s chosen registrar
- Hosting the user’s site or building it
- Bypassing provider limits (for example Namecheap’s IP whitelist or Porkbun’s per-domain API opt-in); the app explains the fix instead
- Shared state for teams: v1 is built for one user per domain

## How it works

Every command runs the same five steps, so new and already-connected projects go through one code path.

*Diagram: Every command plans first, and nothing changes until you confirm (connect flow · plan, confirm, apply, verify)*

A site that is already set up correctly takes the “no” path and is adopted without any change. If you decline at the confirm step, nothing is written.

1. **Detect:** find the deploy target and project from files in the repo (`vercel.json`, `fly.toml`, CDK/Terraform outputs). Ask the user if unsure.
2. **Discover:** read what is live now from the platform, the DNS host and the registrar.
3. **Plan:** compare live state with what the user wants and list the exact changes, Terraform-style (`+ CNAME app → cname.vercel-dns.com`).
4. **Apply:** after the user types yes, take a snapshot, then make the changes.
5. **Verify:** query the domain’s authoritative nameservers directly (not a cached resolver), check CAA records allow the certificate issuer, then confirm the certificate is issued and HTTPS returns 200.

**Four layers**

| Layer | What it is | Who uses it |
| --- | --- | --- |
| `core` | Library with all logic: providers, targets, plan/apply, verify | Everything below |
| `web` | Hosted app with sign-in, OAuth connections, guided steps and email alerts | Non-technical users |
| `cli` | `npx domainkit …`, interactive prompts plus `--yes --json` flags | Developers |
| `mcp` | Thin wrapper exposing the same plan/apply tools | AI agents |

**Works without AI.** Detection uses fixed rules, never an LLM. Questions are interactive prompts in the terminal. Errors come with a plain-English fix. The MCP layer turns the same questions into tool results, and `apply` through MCP still needs a plan ID the user has approved.

**Ownership.** domainkit tracks the records it manages in a local lockfile (`domainkit.lock`), like Terraform state. DNS ownership markers are opt-in and shown in the plan. When used, they go on a prefixed name (`_domainkit.app`), because a name with a CNAME can’t hold any other record, and they store a hash instead of project names, so they don’t reveal infrastructure details.

## Connecting accounts

**The app always uses the easiest method each provider supports, in this order.** The user never chooses a method; they see one button.

| Method | What the user does | Providers |
| --- | --- | --- |
| 1. OAuth sign-in | Clicks Connect, approves on the provider’s own consent page | Cloudflare (self-managed OAuth, user picks which accounts), DigitalOcean, Vercel, Netlify. GoDaddy and Hostinger support OAuth for their own tools; third-party app registration to be confirmed |
| 2. Guided token | Follows a deep link to the exact token page, ticks the listed permissions (shown in a screenshot), pastes the token; domainkit tests it instantly | Porkbun, Spaceship, Namecheap, NameSilo, Name.com, Gandi, IONOS, Dynadot, GoDaddy and Hostinger until OAuth is confirmed, Fly, Render, Railway |
| 3. Guided manual | Adds records by hand: one record per screen, copy buttons, a screenshot of that registrar’s DNS page, a live check that turns green | Squarespace, Lovable and other platforms without an API, any unsupported registrar |
| 4. Domain Connect (later) | Approves a pre-filled change on the DNS provider’s site | Needs domainkit’s templates onboarded with each provider; planned after v1 |

**No account yet?** The app recommends one registrar (Cloudflare by default: at-cost domains, free DNS, OAuth; Porkbun as the alternative) with one line on why, opens its sign-up in a new tab, and waits on the same step until the account is connected.

**Plain language.** Every screen uses outcome words (“Point shop.com at your site”, “Make it secure”). Record types, hosts and values sit behind a “Show details” link for people who want them.

## Commands

Seven commands cover v1. All of them show a plan and wait for yes before changing anything.

| Command | What it does |
| --- | --- |
| `login` | Add and test keys for registrars, DNS hosts and platforms. Stored locally. |
| `set-base <domain>` | Default domain; new projects get `<project>.<domain>` |
| `connect` | Detect, pick a domain, plan, apply, verify. Adopts domains already connected. |
| `status` | Is it connected, is the certificate valid, has anything drifted, when does the domain expire |
| `move --to <target>` | Move a domain to a new deploy target with no downtime |
| `disconnect` | Remove only the records domainkit created |
| `doctor` | Check every key, IP whitelist and API limit, with fixes |

**Flags for scripts:** `--domain`, `--target`, `--yes` (skip the prompt), `--json` (machine-readable output), `--dry-run` (plan only).

**Config:** `connect` writes `domains.config.ts` to remember choices. It is only read when a command runs.

## Providers and deploy targets

There are two kinds of plugin: **providers** (where the domain and DNS live) and **targets** (where the app runs). Each one implements a small interface, so the community can add more.

**Providers (registrar + DNS)**

| Provider | Register | DNS | Note | Release |
| --- | --- | --- | --- | --- |
| Cloudflare | Beta: curated TLDs, no premium | Yes | Recommended DNS host | v1 |
| Porkbun | Yes | Yes | Each domain must be opted in to the API; dry-run writes return `wouldSucceed`; keys can be scoped to IPs and domains | v1 |
| Spaceship | Yes (async, needs billing scope) | Yes | API key + secret, no IP whitelist | v1 |
| GoDaddy | Yes (quote, then confirm) | Yes | v3 API with scoped PATs only; 1+ domain is enough since Apr 2026 | v1.1 |
| Namecheap | Yes | Yes (whole-zone replace) | `setHosts` deletes every record not in the call; API needs eligibility and an IPv4 whitelist; sandbox available | v1.1 |
| Hostinger | Yes | Yes | Never use `overwrite=true` (replaces the whole zone); has validate and snapshot-restore endpoints | v1.1 |
| Name.com | Yes | Yes | v4 REST, per-record CRUD, username + token | v1.1 |
| NameSilo | Yes | Yes | Per-record list/add/update/delete; key shown once; optional IP whitelist | v1.1 |
| DigitalOcean | No | Yes | Bearer token with domain scopes; per-record CRUD | v1.1 |
| Route 53 | Yes | Yes | Uses existing AWS login | v1.2 |
| Gandi | Yes | Yes | LiveDNS v5 with personal access tokens (API keys deprecated) | v1.2 |
| IONOS | Yes | Yes | Hosting DNS API with `X-API-Key`; prefer per-record calls over zone PUT | v1.2 |
| Dynadot | Yes | Yes (whole-zone replace) | `set_dns2` overwrites unless `add_dns_to_current_setting=1`; `get_dns` output doesn’t round-trip | v1.2 |
| OVHcloud, Google Cloud DNS, Azure DNS | Varies | Yes | Use each cloud’s existing login (signed keys, gcloud ADC, `az login`) | v1.2 |
| Squarespace (incl. ex-Google Domains) | n/a | No public DNS API | `doctor` offers to move DNS to Cloudflare, or prints manual steps | Fallback |

**Deploy targets, by how hard connecting is**

| Tier | Examples | How domainkit connects |
| --- | --- | --- |
| 1. Platforms with a domain API | Vercel (and v0, which uses Vercel domains), Netlify, Cloudflare Pages, Fly, Render, Railway, DigitalOcean App Platform, Firebase, Amplify | Attaches the domain through the API, writes the records it returns (including verification TXT), waits for HTTPS. Fully automatic. |
| 2. Site builders without a public domain API | Lovable, Bolt, Framer, Webflow | **Paste-records mode:** the app shows where to add the domain in that builder (screenshots), the user pastes the records it shows into one box, domainkit parses and applies them. |
| 3. Cloud infra | AWS CloudFront/ALB, Azure Front Door, GCP load balancer | Reads the endpoint from IaC outputs, issues the certificate by DNS validation, adds an ALIAS record (CLI only) |
| 4. Raw servers | EC2, VPS, Hostinger VPS, Droplet | Adds A/AAAA to the server IP, warns if the IP is not static, gives a copy-paste HTTPS snippet |
| 5. Shared hosting | Hostinger web hosting, cPanel | Attaches the domain to the hosting plan through its API, or guided manual steps |

**v1 scope:** Cloudflare, Porkbun and Spaceship providers, plus Vercel, Netlify, Fly and raw-server targets. That covers the most common indie setup end to end.

## Edge cases and safety rules

**The one rule: show the plan, then wait for yes.** On top of that, these cases decide whether people trust the tool.

| Situation | What domainkit does |
| --- | --- |
| Domain already connected correctly | Adopts it with zero DNS changes; ownership goes in the local lockfile |
| Domain points at an old host | Builds a migration plan: lower TTL, attach new target, add new records, verify, then remove old ones |
| Domain attached to another project | Stops and asks which project should own it. Never takes it over. |
| Records added by hand (MX, verification TXT, other subdomains) | Never touched. Only records in the lockfile are managed. |
| A managed record was edited by hand later | `status` reports the drift; the user chooses keep or revert |
| Apex domain needs a CNAME | Uses ALIAS or CNAME flattening if the DNS host supports it, otherwise redirects apex to `www` and says so |
| Terraform or CDK already manages the zone | Does not write to it; outputs the records as an IaC snippet instead |
| Moving nameservers with DNSSEC on | Blocks the move until the DS record is removed at the registrar, or the new DNS host’s DS is ready; otherwise the domain stops resolving |
| Moving nameservers with email on the domain | Copies MX, SPF, DKIM and DMARC first and shows them in the plan |
| CAA record blocks the certificate issuer | Stops before apply and shows the CAA record to add |
| Registering a domain costs money | Shows a price quote first and needs `--confirm-spend`. Uses the registrar’s prepaid balance, never card details. |

**Undo:** every apply takes a snapshot of the DNS records first, so any change can be restored.

**Keys:** registrar access can be used to take over a domain, so every path uses the narrowest scope each provider offers (zone-scoped Cloudflare permissions, Porkbun keys limited to chosen domains, GoDaddy PATs with only the needed scopes).

- **CLI:** keys stay in the OS keychain and never reach our servers.
- **Web app:** OAuth tokens and pasted keys are encrypted at rest with a per-user key, never shown again, and can be revoked from one Connections page. The app offers to delete a pasted key right after the connection succeeds for one-off setups.

**MCP limits:** nameserver changes, transfers and DNS migrations are CLI-only and never exposed as MCP tools.

## Known gaps and how we handle them

Some limits come from the providers, not our code. For each one, domainkit detects it in `doctor` and offers the fix.

| Gap | Why it happens | Our answer |
| --- | --- | --- |
| Some builders have no domain API | Lovable, Bolt and similar only show records in their own UI | Paste-records mode with screenshots for each builder |
| Third-party OAuth not confirmed everywhere | GoDaddy and Hostinger use OAuth for their own tools; public app registration isn’t documented | Guided token until confirmed; ask both for partner access |
| Domain Connect needs onboarding | Each template must be approved by each DNS provider | Plan for after v1; start with Cloudflare and GoDaddy |
| Porkbun rejects valid keys | Each domain must be opted in to the API, unless “Opt In All Domains” is on | Detect it, show the toggle with a screenshot |
| Namecheap API blocked | Eligibility rules plus an IPv4 whitelist | Web app: guided manual. CLI: `doctor` shows the setting to change |
| Whole-zone providers can wipe records | Namecheap, Dynadot and Hostinger (overwrite mode) replace the full record set | Read, merge, snapshot, write, re-read; abort if the read fails |
| Railway’s TXT record is in separate fields | The verification TXT comes back as `verificationDnsHost` and `verificationToken`, not in the main record list | Read both fields and add the TXT to the plan |
| Cloudflare Pages apex needs a Cloudflare zone | Apex domains on Pages require Cloudflare nameservers | Offer a subdomain, or the nameserver move with DNSSEC and email checks |
| Nameserver moves can take a site offline | DNSSEC DS records and email records must move first | `migrate-dns` checks DNSSEC and copies mail records before switching |
| Verify sees stale answers | Resolvers cache old and “not found” answers | Query the authoritative nameservers directly |
| HTTPS on raw servers | The certificate lives on the box | Copy-paste Caddy or certbot snippet |
| Every provider reports errors differently | No shared standard | Map errors to a small set of codes, each with a plain-English fix |

## Milestones and success metrics

The plan is six releases, each one usable on its own.

| Release | What ships | Done when |
| --- | --- | --- |
| v0.1 | `core` + `cli`: `login`, `connect`, `status`; Cloudflare + Vercel | A new Vercel project goes live on a subdomain in under 2 minutes |
| v0.2 | `web` beta: Google sign-in, Cloudflare and Vercel OAuth, guided manual mode, paste-records for Lovable and Bolt, “no account” sign-up hand-off | 5 non-technical testers each connect a domain without help |
| v1.0 | Adopt flow, `disconnect`, `doctor`; Porkbun and Spaceship via guided token; Netlify, Fly, Render, Railway and raw-server targets | Adopting 5 real live sites shows zero changes |
| v1.1 | `move`, MCP server; GoDaddy, Namecheap, Hostinger, Name.com, NameSilo, DigitalOcean | A Hostinger-to-Vercel move completes with no downtime |
| v1.2 | Route 53, Gandi, IONOS, Dynadot, cloud DNS; plugin template for contributors | First adapter merged from an outside contributor |
| v2 | Domain Connect templates with Cloudflare and GoDaddy | One-click approval works on both |

**Success metrics**

- Time from “Connect” to live HTTPS: under 2 minutes for tier-1 targets with OAuth
- 80% of non-technical web users who start a connection finish it without contacting support
- 70% of users who arrive with no registrar account come back connected within a day
- Zero incidents where domainkit broke a working site
- 90% of CLI `connect` runs finish without opening a provider dashboard, once login is done
- Weekly active connections, npm downloads and GitHub stars as adoption signals

## Open questions

- [ ] Final name: is `domainkit` free on npm, GitHub and as a .com/.app?
- [ ] Business model: free CLI plus a free web tier with a paid plan, or registrar referral fees?
- [ ] Will GoDaddy and Hostinger register domainkit as a third-party OAuth app?
- [ ] Which site builders get screenshot guides first (Lovable, Bolt, Framer, Webflow)?
- [ ] Domain Connect: worth the onboarding work before v2?
- [ ] Teams after v1: shared state in the web app, or a committed lockfile for CLI users?

# Build plan

Dec 19, 2026

The build runs in eight steps, each ending with something that works. Steps 0–5 produce v0.1 (Cloudflare + Vercel end to end); later steps widen coverage.

## At a glance

*Diagram: v0.1 ships after step 5; steps 6 and 7 widen it (build order · 8 steps, v0.1 gate after step 5)*

Each step depends on the one before it. Steps 2 and 3 can run in parallel once the interfaces from step 1 are fixed.

## Step 0: Repo and stack

**Goal:** an empty monorepo where `npx domainkit --help` runs.

1. Create a pnpm workspace with these packages:
   - `core`: types, plan engine, lockfile, verify
   - `providers/cloudflare`, `providers/porkbun`, `providers/spaceship` (more later)
   - `targets/vercel`, `targets/netlify`, `targets/fly`, `targets/server`
   - `cli`: the `domainkit` binary
   - `mcp`: the optional MCP server
2. Use TypeScript, ESM, Node 20+, `tsup` for builds, `vitest` for tests and `zod` for every API response schema.
3. Pick the libraries:

| Need | Choice | Why |
| --- | --- | --- |
| MCP server | `@modelcontextprotocol/server` (SDK v2) | v2 is the current stable line for the 2026-07-28 spec; v1.x is maintenance-only ([source](https://app.unpkg.com/@modelcontextprotocol/sdk@1.32.2/files/README.md)) |
| Keychain | `@napi-rs/keyring` | `keytar` is deprecated; this ships prebuilt binaries ([source](https://github.com/apify/mcpc/pull/7)) |
| Prompts | `@clack/prompts` | Clean interactive prompts and spinners |
| Arg parsing | `citty` or `commander` | Subcommands and flags |
| HTTP | Native `fetch` | No extra dependency |

Add a `web` package as well (Next.js, Postgres, an auth library with Google sign-in). It stays empty until Step 5b.

**Done when:** CI builds every package and `npx domainkit --help` prints the command list.

## Step 1: Core types and the plan engine

**Goal:** given live records and desired records, produce a correct, safe plan. No network yet.

1. **Define the record model:** `{ name (FQDN), type, content, ttl, priority?, proxied? }`, with names normalised to lower-case FQDNs.
2. **Define the `Provider` interface:**

```ts
interface Provider {
  id: string
  capabilities(): { register: boolean; dns: boolean; nameservers: boolean; dryRun: boolean }
  listDomains(): Promise<Domain[]>
  listRecords(zone: string): Promise<LiveRecord[]>   // includes provider record IDs
  applyChanges(zone: string, changes: Change[]): Promise<ApplyResult>
  getNameservers(zone: string): Promise<string[]>
  checkAvailability?(names: string[]): Promise<Quote[]>
  register?(quote: Quote): Promise<Operation>
}
```

3. **Define the `Target` interface:** `detect(repoDir)`, `resolveEndpoint()`, `attachDomain(domain)`, `requiredRecords(domain)`, `verify(domain)`.
4. **Write the diff engine:** compare desired vs live for managed names only, and output `create`, `update` and `delete` changes. Records not in the lockfile are never in a delete.
5. **Make plans tamper-proof:** each plan has an ID and a hash of the live records it was built from. `apply` re-reads live state and refuses if the hash changed.
6. **Add validation rules:** a CNAME can’t share its name with any other record, no CNAME at the apex (use ALIAS or flattening), and each provider’s TTL minimum.
7. **Define error codes** (`AUTH_FAILED`, `API_ACCESS_DISABLED`, `IP_NOT_WHITELISTED`, `RATE_LIMITED`, `CONFLICT`, `STALE_PLAN`), each with a plain-English fix.

**Done when:** unit tests cover the diff for adopt (no changes), new subdomain, update, conflict and stale plan.

## Step 2: Provider adapters

**Goal:** read and write DNS on Cloudflare, Porkbun and Spaceship through the `Provider` interface. Build them in that order.

| Provider | Auth | Read | Write | Watch out for |
| --- | --- | --- | --- | --- |
| [Cloudflare](https://developers.cloudflare.com/api/dns/records/) | Bearer token, zone-scoped `DNS Write` | `GET /zones/{id}/dns_records` (cursor or offset pages) | `POST /zones/{id}/dns_records/batch`; runs deletes, then patches, puts, posts | Registrar API is beta: call `domain-check` first, register only standard (non-premium) domains |
| [Porkbun](https://porkbun.com/llms.txt) | API key + secret | `/domain/listAll` with `api_access=yes` shows domains the key can touch | `/dns/create`, `/dns/edit`, `/dns/delete` | Domains must be opted in to API access; dry-run writes return `wouldSucceed`, so use them in `plan` |
| [Spaceship](https://docs.spaceship.dev/) | `X-Api-Key` + `X-Api-Secret` headers | `GET /v1/dns/records/{domain}` with `take` (1–500) and `skip` | `PUT /v1/dns/records/{domain}` (1–500 items), `DELETE` same path | Never send `force`: it turns off the conflict checker. Nameserver changes allow 5 calls per domain per 300 s. Registration exists: `POST /v1/domains/{domain}`, async 202, needs `domains:billing` |

For each adapter:

1. Map the provider’s record format to the core model and back.
2. Map its errors to the core error codes.
3. Respect its rate limits with a shared retry-with-backoff helper.
4. Write contract tests against a real throwaway domain, plus recorded fixtures for CI.

**Done when:** list, create, update and delete pass on all three providers, and the Porkbun dry-run feeds into `plan`.

### Step 2b: Remaining providers (v1.1 and v1.2)

Providers fall into two write styles, and the style decides how risky the adapter is:

- **Per-record** (Cloudflare, Porkbun, Spaceship, GoDaddy v3, Name.com, NameSilo, DigitalOcean, Gandi, IONOS, Route 53): change one record at a time. Safe by default.
- **Whole-zone replace** (Namecheap, Dynadot, Hostinger with overwrite): every write sends the full record set, and anything missing is deleted. These adapters must read the zone, merge the change, snapshot, write the full set, then re-read and compare. If the first read fails or returns nothing, abort instead of writing.

| Provider | Auth | Records API | Watch out for |
| --- | --- | --- | --- |
| [GoDaddy](https://developer.godaddy.com/docs/api-users/manage-domains/dns) | PAT (Bearer) with `domains.domain:read`, `domains.dns:update`, `domains.nameserver:update` | `/v3/domains/zones/{zone}/dns-records`, paged | `PUT` on a record replaces it fully: send name, type, data and ttl every time |
| [Namecheap](https://www.namecheap.com/support/api/methods/domains-dns/set-hosts.aspx) | API user + key + whitelisted client IP | `domains.dns.getHosts` / `setHosts` (XML) | Whole-zone replace. Production API needs 20+ domains, $50 balance or $50 spent in 2 years. Test in the sandbox |
| [Hostinger](https://developers.hostinger.com/) | Bearer API token | `PUT /api/dns/v1/zones/{domain}` | Always `overwrite: false`; use the validate endpoint in `plan` and snapshots for rollback |
| [Name.com](https://www.name.com/api-docs/dns) | Basic auth `username:token` | `/v4/domains/{domain}/records` | Has a separate dev endpoint (`api.dev.name.com`) for tests |
| [NameSilo](https://www.namesilo.com/blog/en/dns/updating-dns-records-programmatically-via-the-namesilo-api) | API key in the query string | `dnsListRecords`, `dnsAddRecord`, `dnsUpdateRecord`, `dnsDeleteRecord` | List returns `record_id` but update and delete take it as `rrid`. Keys can’t be viewed again after creation |
| [DigitalOcean](https://docs.digitalocean.com/products/networking/dns/reference/api/domain-records/) | Bearer token, `domain:read` / write scopes | `/v2/domains/{name}/records` | DNS only, no registration |
| [Gandi](https://api.gandi.net/docs/livedns/) | Bearer personal access token | `https://api.gandi.net/v5/livedns` | Old `Apikey` auth is deprecated; sandbox API exists |
| [IONOS](https://pkg.go.dev/github.com/ionos-developer/dns-sdk-go) | `X-API-Key` | `https://api.hosting.ionos.com/dns/v1/zones/{zoneId}/records` | Zone `PUT` replaces records; use `PATCH` or per-record calls |
| [Dynadot](https://dynadot.com/community/forums/customer-feedback/suggested-api-improvements-11099) | API key | `get_dns` / `set_dns2` | Overwrites unless `add_dns_to_current_setting=1`; `get_dns` output needs reformatting (case, field names) before `set_dns2` |
| Route 53, Google Cloud DNS, Azure DNS, OVHcloud | Existing cloud login | Cloud SDKs | Batch changes, so map one plan to one change batch |
| Squarespace | None | No public DNS API found | Fallback: offer `migrate-dns --to cloudflare`, or print manual steps |

**Done when:** each adapter passes the same contract test suite as the v1 providers, and the whole-zone adapters also pass a “read fails mid-apply” test without losing records.

## Step 3: Deploy targets

**Goal:** attach a domain on the platform and get back the exact records it needs. Start with Vercel, then Netlify, Fly and raw servers.

| Target | Detect from | Attach | Get required records | Watch out for |
| --- | --- | --- | --- | --- |
| [Vercel](https://vercel.com/docs/rest-api/domains) | `.vercel/project.json`, `vercel.json` | `POST /v10/projects/{idOrName}/domains` | `GET /v6/domains/{domain}/config?projectIdOrName=…` returns `recommendedCNAME` and `recommendedIPv4` | The attach response only carries the TXT verification, not the CNAME/A targets, which are now per-project values. Always read them from `/config`, never hard-code `cname.vercel-dns.com` |
| [Netlify](https://developers.netlify.com/guides/adding-your-domain-using-netlify-api) | `netlify.toml`, `.netlify/state.json` | `PATCH /api/v1/sites/{site_id}` with `custom_domain` | CNAME to the site’s `*.netlify.app` host | `domain_aliases` replaces the whole list: read it, add yours, write it back |
| [Fly](https://fly.io/docs/machines/api/certificates-resource/) | `fly.toml` | `POST /v1/apps/{app}/certificates/acme` | `GET /v1/apps/{app}/certificates/{hostname}` lists DNS requirements | Use `POST …/check` to poll; for zero-downtime moves, issue the cert first, then switch DNS |
| Raw server | `--target server --ip …`, or a Dockerfile with no platform config | None | A/AAAA to the IP | Warn if the IP isn’t static; print a Caddy or certbot snippet |

More targets for v1.0, and the site builders non-technical users rely on:

| Target | Attach | Records | Watch out for |
| --- | --- | --- | --- |
| [Cloudflare Pages](https://developers.cloudflare.com/api/pages/domains/methods/create/) | `POST /accounts/{id}/pages/projects/{name}/domains` (`Pages Write`) | CNAME to `<project>.pages.dev` for subdomains | Apex domains must be a zone on the same Cloudflare account |
| [Render](https://community.render.com/t/custom-domain-setup-api/39148) | “Add custom domain” endpoint | Returned by the API | Use the API key from account settings (guided token) |
| [Railway](https://docs.railway.com/integrations/api/manage-domains) | GraphQL `customDomainCreate` | CNAME from the status records, plus TXT from `verificationDnsHost` / `verificationToken` | Missing the TXT leaves the domain stuck validating ownership |
| [Lovable](https://docs.lovable.dev/features/custom-domain-connect) | User adds the domain in Lovable and picks manual setup | A record + verification TXT, pasted by the user | Custom domains need a paid Lovable plan; say so before starting |
| [Bolt](https://support.bolt.new/cloud/domains/connect) | User adds the domain in Bolt | Verification TXT, then the pointing records | Bolt warns if the domain is already used on Netlify |
| v0 | Uses Vercel’s domain system | Same as the Vercel adapter | Detect and route to the Vercel target |

**Paste-records parser:** accept the record block in the formats builders show (tables copied from a page, “Type / Name / Value” lines, zone-file lines), show the parsed records back in plain words, and ask for a confirm before planning.

Steps for each target:

1. Implement `detect` with a confidence score; below a threshold, the CLI asks.
2. Implement `attachDomain` and `requiredRecords`, and feed the records into the Step 1 plan.
3. Implement `verify` using the platform’s own status (Vercel `verify`, Fly `check`) plus the Step 5 checks.

**Done when:** `domainkit connect` takes a real Vercel project to a live HTTPS subdomain on Cloudflare.

## Step 4: The CLI

**Goal:** every PRD command works interactively and in scripts.

1. **`login`:** pick a provider or platform, open its token page, paste the key, test it with one read call, save it with `@napi-rs/keyring` under `domainkit/<provider>`. Fall back to `.env` only with `--env`.
2. **`doctor`:** for each saved key, check auth, scopes, Porkbun API opt-in, Namecheap whitelist and rate-limit headroom. Print one fix per problem.
3. **`connect`:** detect target → pick domain (suggest `<project>.<base>`) → discover → plan → render diff → confirm → apply → verify.
4. **`status`**, **`disconnect`**, **`move`**, **`set-base`:** thin wrappers over the same plan engine.
5. **Plan rendering:** Terraform-style lines (`+`, `~`, `-`) with the provider name and a one-line summary at the bottom.
6. **Script mode:** `--yes`, `--json`, `--dry-run`, `--domain`, `--target`. Exit codes: 0 done, 1 error, 2 plan has changes (for `--dry-run`).

**Done when:** a new user goes from `npx domainkit login` to a live domain without reading docs.

## Step 5: Verify, lockfile, snapshots and rollback

**Goal:** every change can be checked, traced and undone.

1. **Authoritative verify:** look up the zone’s NS records, then query those nameservers directly with Node’s `dns.Resolver` and `setServers()`. Poll with backoff until the new records answer.
2. **CAA check:** before apply, read CAA records; if they exist and don’t allow the platform’s certificate issuer, stop and show the record to add.
3. **HTTPS check:** `fetch` the domain over HTTPS until it returns 2xx/3xx with a valid certificate, or time out with the platform’s own status message.
4. **Lockfile:** `domainkit.lock` (JSON) records each managed record’s name, type, provider and provider record ID. Adopt writes only this file.
5. **Snapshots:** before every apply, save the zone’s full record list to `~/.domainkit/snapshots/<zone>/<timestamp>.json`.
6. **Rollback:** diff a snapshot against live state and run it through the normal plan and confirm flow.

**Done when:** a test that breaks a record mid-apply is fully restored by rollback.

## Step 5b: Web app for non-technical users

**Goal:** the same `connect` flow as the CLI, as a short guided flow a non-technical person can finish alone.

1. **Sign-in:** Google and email magic link. No passwords to create.
2. **“Where is your site?”** A logo grid (Vercel, Netlify, Lovable, Bolt, Framer, Hostinger, “Somewhere else”). OAuth targets connect in one click; builders open paste-records mode with screenshots.
3. **“Do you have a domain?”**
   - Yes: type it; domainkit detects the registrar and DNS host from WHOIS/RDAP and NS records.
   - No: live availability search, then a hand-off to the recommended registrar’s sign-up in a new tab. The step polls until the new account is connected.
4. **Connect the registrar** with the best method from the PRD’s “Connecting accounts” table: OAuth first, then guided token, then guided manual.
5. **Plan in plain words** (“Point priyasbakes.com at your Lovable site. Nothing else changes.”), one Connect button, “Show details” for record-level info.
6. **Progress and alerts:** Checking → Securing → Live, plus an email when it’s done or if it stalls, with the one thing to fix.
7. **Connections page:** list and revoke every linked account; tokens encrypted at rest with a per-user key.
8. **Guided manual pages:** one per registrar and builder, with screenshots kept in a content folder so the community can update them when dashboards change.

**Done when:** five people with no DNS knowledge (two with no registrar account) each get a site live on a new domain without help.

## Step 6: MCP server

**Goal:** the same core, exposed as MCP tools, with no new logic.

1. Build `domainkit mcp` on SDK v2: `serveStdio` plus one `registerTool` per tool, with `zod/v4` input schemas.
2. Expose only these tools:

| Tool | What it does | Writes? |
| --- | --- | --- |
| `detect_project` | Returns target, project and confidence | No |
| `status` | Connection, certificate, drift, expiry | No |
| `plan_connect` | Returns a plan ID and the diff | No |
| `apply_plan` | Applies a plan by ID if it isn’t stale | Yes |
| `check_availability` | Domain availability and price | No |

3. Never expose nameserver changes, migrations, transfers or registration. Those stay CLI-only.
4. Mark `apply_plan` as destructive in tool annotations so clients ask the user first.
5. Return the same error codes and fixes as the CLI, so the agent can explain them.
6. Document a `.mcp.json` snippet: `{ "command": "npx", "args": ["domainkit", "mcp"] }`.

**Done when:** Claude Code can plan and apply a subdomain connection, and every apply shows the user the plan first.

## Step 7: Testing, docs and release

**Goal:** a public v0.1 people can trust with live domains.

1. **Test layers:**
   - Unit: diff engine, validation, error mapping
   - Contract: each adapter against a real throwaway domain, run nightly; recorded fixtures in PR CI
   - Registration: use Cloudflare’s registrar sandbox endpoints so tests never buy a real domain
   - End to end: a test Vercel project connected to a test subdomain, then disconnected
2. **Docs:** a README quickstart, one setup page per provider (where to create the token, which scopes, which toggles), and a page per target.
3. **Release:** version with Changesets, publish to npm with provenance, tag `v0.1.0`.
4. **Dogfood:** connect your own projects on rishipaul.com before announcing.

**Done when:** five real sites are adopted with zero changes and one new project goes live through `connect`.

## Sources

- [MCP TypeScript SDK v2 docs](https://ts.sdk.modelcontextprotocol.io/v2/) and [v1.x maintenance notice](https://app.unpkg.com/@modelcontextprotocol/sdk@1.32.2/files/README.md)
- [keytar → @napi-rs/keyring migration](https://github.com/apify/mcpc/pull/7)
- [Cloudflare DNS records API](https://developers.cloudflare.com/api/dns/records/), [batch endpoint](https://developers.cloudflare.com/api/dns/records/methods/bulk-apply/), [Registrar API](https://developers.cloudflare.com/registrar/registrar-api/)
- [Porkbun API overview](https://porkbun.com/llms.txt) and [getting started](https://kb.porkbun.com/article/307-getting-started-porkbun-api)
- [Spaceship API reference](https://docs.spaceship.dev/)
- [Vercel domains endpoints](https://vercel.com/docs/rest-api/domains), [domain configuration](https://vercel.com/docs/rest-api/domains/get-a-domain-s-configuration), [dynamic CNAME discussion](https://community.vercel.com/t/domain-cname-a-dns-records-in-vercel-rest-api-and-sdk/18783)
- [Netlify: add a domain via API](https://developers.netlify.com/guides/adding-your-domain-using-netlify-api), [domain\_aliases replaces the list](https://answers.netlify.com/t/how-to-create-dynamic-domain-aliases-or-via-api/34353)
- [Fly.io certificates API](https://fly.io/docs/machines/api/certificates-resource/)

Additional providers:

- [GoDaddy v3 DNS guide](https://developer.godaddy.com/docs/api-users/manage-domains/dns) and [single-domain API access](https://www.godaddy.com/resources/news/godaddy-dns-api-now-works-with-a-single-domain)
- [Namecheap setHosts](https://www.namecheap.com/support/api/methods/domains-dns/set-hosts.aspx), [API intro](https://namecheap.com/support/api/intro/), [eligibility](https://www.namecheap.com/support/knowledgebase/article.aspx/9739/2208/how-to-connect-a-domain-to-a-server-or-hosting/)
- [Name.com DNS API](https://www.name.com/api-docs/dns)
- [NameSilo DNS API guide](https://www.namesilo.com/blog/en/dns/updating-dns-records-programmatically-via-the-namesilo-api)
- [DigitalOcean domain records](https://docs.digitalocean.com/products/networking/dns/reference/api/domain-records/)
- [Gandi LiveDNS API](https://api.gandi.net/docs/livedns/)
- [IONOS DNS SDK (endpoints)](https://pkg.go.dev/github.com/ionos-developer/dns-sdk-go)
- [Dynadot API overwrite behaviour](https://www.dynadot.com/forums/api/setting-sub-domains-with-set_dns-not-working-8006), [get\_dns/set\_dns2 format mismatch](https://dynadot.com/community/forums/customer-feedback/suggested-api-improvements-11099)
- [Squarespace DNS settings (dashboard only)](https://support.squarespace.com/hc/en-us/articles/360002101888-Adding-custom-DNS-records-to-your-Squarespace-managed-domain)

Non-technical onboarding and connection methods:

- [Cloudflare self-managed OAuth](https://developers.cloudflare.com/changelog/post/2026-06-03-public-oauth-clients/) and [account-level consent](https://developers.cloudflare.com/changelog/post/2026-04-14-oauth-consent-and-revoke/)
- [DigitalOcean OAuth API](https://docs.digitalocean.com/reference/api/oauth/)
- [Netlify OAuth for agents and apps](https://netlify.com/auth.md)
- [Vercel integration access tokens](https://vercel.com/docs/integrations/create-integration/vercel-api-integrations)
- [Hostinger API authentication](https://docs.hostinger.com/api-reference/overview) and [MCP OAuth](https://socket.dev/npm/package/hostinger-api-mcp/overview/2.9.1)
- [GoDaddy Developer Platform launch (PAT or OAuth)](https://www.godaddy.com/resources/news/introducing-the-godaddy-developer-platform-domain-apis-for-developers-and-their-agents)
- [Fly.io access tokens](https://fly.io/docs/security/tokens/)
- [Domain Connect DNS providers](https://www.domainconnect.org/dns-providers), [Vercel as a Domain Connect provider](https://vercel.com/docs/domains/domain-connect), [Domain Connect IETF draft](https://datatracker.ietf.org/doc/draft-ietf-dconn-domainconnect/)
- [Entri Connect overview](https://developers.entri.com/connect/overview) and [pricing](https://www.g2.com/products/entri)
- [Lovable custom domains](https://docs.lovable.dev/features/custom-domain-connect), [Bolt custom domains](https://support.bolt.new/cloud/domains/connect)
- [Railway domains API](https://docs.railway.com/integrations/api/manage-domains), [Cloudflare Pages domains API](https://developers.cloudflare.com/api/pages/domains/methods/create/)
