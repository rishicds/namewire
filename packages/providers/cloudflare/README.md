# @domainkit/provider-cloudflare

Cloudflare DNS for [domainkit](https://github.com/rishipaul/domainkit). Lists your zones, reads records and
writes every change in a plan as one batch (`POST /zones/{id}/dns_records/batch`), which Cloudflare runs in a
single transaction: deletes, then patches, then creates.

## Create the token

1. Open [dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens) and choose
   **Create Token → Create Custom Token**.
2. Permissions: **Zone → Zone → Read** and **Zone → DNS → Edit**. Nothing else.
3. Zone Resources: **Include → Specific zone** for each domain domainkit should manage.
4. Run `domainkit login cloudflare`, or set `CLOUDFLARE_API_TOKEN`.

Optional: add **Account → Registrar Domains → Read** to let domainkit check domain availability through the
Registrar API (beta). Registering domains is not part of v1.

## Good to know

- Cloudflare flattens a CNAME at the zone root, so the apex can point at Vercel or Netlify directly.
  An `ALIAS` record is written as a flattened `CNAME`.
- TTL `1` means "automatic"; domainkit shows it as no TTL. The lowest fixed TTL is 60 seconds.
- The orange cloud (`proxied`) is kept as you set it. Updates leave it alone unless the plan sets it.
- Record types domainkit doesn't model (HTTPS, SVCB, TLSA, …) are left untouched.
