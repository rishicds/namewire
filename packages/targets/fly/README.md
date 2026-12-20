# @rishicds/namewire-target-fly

Connects a domain to a [Fly.io](https://fly.io) app through the Machines API certificates resource. namewire
asks Fly for an ACME certificate, writes the DNS records and checks the result with `POST …/check`.

## Token

1. Narrowest option: an app-scoped deploy token from `fly tokens create deploy -a <app>`.
   Or use the dashboard: <https://fly.io/dashboard/personal/tokens>.
2. Save it with `namewire login fly`, or set `FLY_API_TOKEN`. Paste the whole `FlyV1 …` string.

## Detection

`fly.toml` with `app = "name"`, confidence 0.9.

## Records

- Before the certificate exists, Fly has no DNS requirements to read. namewire uses a CNAME to `<app>.fly.dev`,
  which every Fly app answers on.
- After attaching, a subdomain uses the `cname` from Fly's `dns_requirements`. An apex domain switches to the A/AAAA
  addresses Fly returns, because a CNAME can't sit at the apex without flattening. This shows up as a short second plan.

## Gotchas

- Zero-downtime moves: namewire attaches (issues the certificate) before it changes DNS.
- `disconnect` and `move` detach the hostname as an approved plan step with
  `DELETE /v1/apps/{app}/certificates/{hostname}`, which removes it and its certificates. Already removed counts as done.
- Let's Encrypt allows 50 certificates per registered domain per week. Many retries can reach that limit.
- CAA: if your domain has CAA records, they must allow `letsencrypt.org`.
