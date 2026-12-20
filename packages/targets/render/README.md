# @rishicds/namewire-target-render

Connects a domain to a [Render](https://render.com) web service or static site. namewire adds the domain to the
service through the REST API, writes the records Render needs at your DNS host, and waits for Render to verify them.

## Setup

1. Open <https://dashboard.render.com/u/settings?add-api-key> and click **Create API key**.
2. **Workspace:** pick only the workspace that owns the service.
3. **Permissions:** give **Services** Read & write. Custom domains belong to the service; Render has no narrower
   permission for them. Leave everything else cleared.
4. Copy the key (Render shows it once). Save it with `namewire login render`, or set `RENDER_API_KEY`.
5. Find the service ID: open the service in the dashboard. It is the `srv-…` part of the URL
   (`dashboard.render.com/web/srv-…`). The exact service name also works if it is unique across the key's services.

## Credentials

| Field    | Env var          | Required | Notes                                   |
| -------- | ---------------- | -------- | --------------------------------------- |
| `apiKey` | `RENDER_API_KEY` | yes      | Scoped API key, sent as a Bearer token. |

## Records

| Domain                  | Record                                                     | Source                                                                          |
| ----------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Subdomain (`app.x.com`) | `CNAME` to the service's own host, e.g. `shop-app.onrender.com` | Read from `serviceDetails.url` of `GET /v1/services/{serviceId}`                |
| Root (`x.com`)          | `A` to `216.24.57.1` (Render's load balancer)              | [Render docs](https://render.com/docs/configure-other-dns): the A-record fallback |

CAA: if your domain has CAA records, they must allow `letsencrypt.org` and `pki.goog` (Google Trust Services).

## Detection

- `render.yaml`: uses the first `name:` under `services:`, confidence 0.6, so the CLI asks you to confirm it.
  A Blueprint can hold several services; pick the right one with `--project`.

## API calls

- `GET /v1/services/{serviceId}` or `GET /v1/services?name=…`: the service and its host.
- `GET /v1/services/{serviceId}/custom-domains/{name}`: is the domain attached, is it verified.
- `POST /v1/services/{serviceId}/custom-domains` with `{ "name": … }`: attach (only from an approved plan).
- `DELETE /v1/services/{serviceId}/custom-domains/{name}`: detach. Already removed counts as done.
- `POST /v1/services/{serviceId}/custom-domains/{name}/verify`: asks Render to re-check DNS while unverified.

## Caveats

- Adding `shop.com` makes Render add `www.shop.com` as a redirect, and the other way round. namewire points only the
  name you connect and says so in the plan. Connect the partner name too if you want the redirect.
- For a root domain Render prefers an ALIAS/ANAME (flattened CNAME) to the service host. namewire writes the documented
  A record instead, which every DNS host supports. Render asks Cloudflare users for a CNAME; if Cloudflare hosts your
  DNS, check the result in Render's dashboard.
- Remove `AAAA` records: Render is IPv4 only. The plan replaces pointing records at the connected name anyway.
- Render's API does not say which service owns a domain, so namewire cannot name it before attaching. If another
  service holds it, attach stops with a conflict and changes nothing on Render.
- "Live" means Render reports the domain as verified. The API does not expose certificate status; Render issues the
  certificate shortly after.
- Background workers, cron jobs and private services have no public address and are refused.
- Wildcard domains (`*.x.com`) need extra `_acme-challenge` and `_cf-custom-hostname` records and are not supported.
- Plans include a limited number of custom domains (Hobby 2, Pro 15); Render bills extra ones.

## Tests

Unit tests use a fake `fetch`. The read-only live check runs when `NAMEWIRE_LIVE_RENDER_API_KEY` and
`NAMEWIRE_LIVE_RENDER_SERVICE` (a `srv-…` ID or name of a web service) are set.
