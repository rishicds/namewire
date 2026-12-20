# @rishicds/namewire-target-railway

Connects a domain to a [Railway](https://railway.com) service. namewire adds the domain to the service through
Railway's GraphQL API, reads the exact records Railway wants for it, writes them at your DNS host and waits for HTTPS.

## Setup

1. Create a token at <https://railway.com/account/tokens>. Choose the **workspace that owns the project**: a
   workspace token can't reach your other workspaces. An account token ("No workspace") also works but can see everything.
2. Save it with `namewire login railway`, or set `RAILWAY_API_TOKEN`.
3. Find the IDs. Run `railway link` in the repo and namewire reads them for you. Otherwise open the service on
   Railway: the URL is `railway.com/project/<projectId>/service/<serviceId>`.
4. Give the project as `<projectId>/<serviceId>`. namewire uses the `production` environment. For another one, add it:
   `<projectId>/<serviceId>/<environment name or ID>`.

| Field | Env var | Required |
| --- | --- | --- |
| Account or workspace token | `RAILWAY_API_TOKEN` | yes |

Project tokens (`RAILWAY_TOKEN`) are not supported: Railway sends them in a different header
(`Project-Access-Token`), and namewire has not checked that they may add custom domains.

## Detection

- `railway link` (the entry for this folder in `~/.railway/config.json`): project, service and environment IDs,
  confidence 0.9. namewire reads only that folder's entry.
- `railway.json` or `railway.toml` only: Railway, confidence 0.5. These files hold no IDs, so the CLI asks for them.

## Records

Railway makes the values when the domain is added, so a first plan only adds the domain. Apply then shows a
second, short plan with:

- a `CNAME` from the domain to its own target, such as `g05ns7.up.railway.app`, read from the domain's
  `status.dnsRecords`;
- a `TXT` at `_railway-verify.<name>` with `railway-verify=<token>`, read from `status.verificationDnsHost` /
  `verificationToken`. Railway says both are required: without the TXT the site answers 404.

## Gotchas

- **Root domains** (`shop.com`) get a CNAME too. That needs a DNS host with CNAME flattening or ALIAS records
  (Cloudflare, DNSimple, Namecheap, bunny.net). namewire turns it into an ALIAS where the host supports one, and
  otherwise stops and suggests `www`.
- **Cloudflare proxy:** set SSL/TLS to *Full*, not *Full (strict)*. Names deeper than one level
  (`a.b.shop.com`) must be *DNS only*.
- **CAA:** if your domain has CAA records, they must allow `letsencrypt.org`.
- **Plan limits:** Trial 1 custom domain, Hobby 2 per service, Pro 20 per service.
- `disconnect` and `move` remove the domain with `customDomainDelete`, as an approved plan step. Already removed
  counts as done.
- If the domain is already on another Railway service, adding it fails and namewire stops with a conflict. It never
  moves the domain.

## Tests

`pnpm test` runs offline against a fake API. The live contract test is skipped unless `NAMEWIRE_LIVE_RAILWAY_TOKEN` and `NAMEWIRE_LIVE_RAILWAY_PROJECT` (`<projectId>/<serviceId>`) are set; it is read-only.
