# @rishicds/namewire-provider-godaddy

GoDaddy DNS for [namewire](https://github.com/rishicds/namewire). Uses the GoDaddy Domains **v3** API, which
gives every record its own ID. namewire creates, replaces and deletes one record at a time, so other values
at the same name (a second TXT, a second A) are never touched.

## Create the token

1. Sign in at [developer.godaddy.com/personal-access-token](https://developer.godaddy.com/personal-access-token)
   **with the GoDaddy account that owns the domain**, and click **Generate Token**.
2. Under permissions, tick **domains.domain:read** and **domains.dns:update** (or the whole
   "Domains & DNS" bundle). To let namewire forward a root domain, tick **domains.domain:update** too.
   Pick an expiry; namewire asks again when it runs out.
3. Copy the token. GoDaddy shows it once.
4. Run `namewire login godaddy`, or set `GODADDY_PAT`.

Classic GoDaddy API keys (`sso-key key:secret`) don't work: GoDaddy has deprecated them for Domains, and the v3
API refuses them.

### Test environment (OTE)

GoDaddy runs a test environment at `api.ote-godaddy.com`. To use it, answer `ote` to the optional
**Environment** question at login, or set `GODADDY_ENVIRONMENT=ote`. Leave it empty for production.

## Environment variables

| Variable              | Required | Meaning                                       |
| --------------------- | -------- | --------------------------------------------- |
| `GODADDY_PAT`         | yes      | Personal Access Token                         |
| `GODADDY_ENVIRONMENT` | no       | `production` (default) or `ote` for test API  |
| `GODADDY_SHOPPER_ID`  | no       | Customer number; only forwarding needs it      |

Live contract test: `NAMEWIRE_LIVE_GODADDY_TOKEN`, `NAMEWIRE_LIVE_GODADDY_ZONE`, and optionally
`NAMEWIRE_LIVE_GODADDY_ENVIRONMENT`.

## Capabilities

| Capability        | Value | Why                                                                |
| ----------------- | ----- | ------------------------------------------------------------------ |
| DNS read/write    | yes   | per record, by ID                                                  |
| Dry run           | no    | the API has no validate-only write                                 |
| ALIAS             | no    | v3 accepts only A, AAAA, CNAME, MX, TXT, NS, SRV and CAA           |
| Apex flattening   | no    | a CNAME at the root is refused                                     |
| Forwarding        | yes   | v2 forwards API, 301 (`REDIRECT_PERMANENT`)                        |
| Lowest TTL        | 600   | GoDaddy accepts 600 to 86400 seconds; namewire clamps to that range |

## Good to know

- **Account eligibility.** GoDaddy only lets the API manage DNS for accounts that hold at least one domain or
  are on a plan that grants management access
  ([Authentication → Account requirements](https://developer.godaddy.com/docs/api-users/auth)). Other
  accounts get `403 ACCOUNT_NOT_ELIGIBLE`, which namewire reports as `API_ACCESS_DISABLED`. A plain 403
  usually means the token is missing a permission and is reported as `AUTH_FAILED`.
- **Nameservers.** Records only take effect while the domain uses GoDaddy's nameservers (`*.domaincontrol.com`).
  If the domain points somewhere else, namewire stops before planning and names the nameservers in use.
  Connect that provider instead.
- **The root of the domain.** GoDaddy has no ALIAS record and no CNAME flattening, so a platform that needs a
  CNAME at the root (Railway, Render, Vercel's CNAME) can't be pointed at it directly. namewire connects
  `www` instead and forwards the root to `https://www.<domain>/` with a 301 through the
  [v2 forwarding API](https://developer.godaddy.com/docs/api-users/domains/manage/forwarding). The plan shows
  it; `namewire disconnect` removes the forward and `namewire undo` restores the one before. Forwarding is
  keyed by a customer ID that GoDaddy only returns for your **customer number** (click your name in GoDaddy):
  give it at `namewire login godaddy` or as `GODADDY_SHOPPER_ID`. While a forward is on, GoDaddy manages the
  root's own A record and doesn't let it be edited.
- **Not yet verified live:** that GoDaddy serves the forwarded root over HTTPS (newer help pages say it does,
  an older one says it doesn't), and what GoDaddy puts back at the root when a forward is removed. Run
  `namewire status` after the first connect.
- **Rate limits.** About 60 requests a minute per token. namewire retries reads; when the limit holds it fails
  with `RATE_LIMITED`. Wait a minute and run it again.
- **Writes are never retried.** GoDaddy's create isn't idempotent, so a retry after a server error could add a
  duplicate. If a write fails, make a new plan: it shows what actually landed.
- GoDaddy's own NS and SOA records can't be changed through the API (`CONFLICT`).
