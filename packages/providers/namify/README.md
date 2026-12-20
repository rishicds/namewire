# @rishicds/namewire-provider-namify

Namify DNS for [namewire](https://github.com/rishicds/namewire). Reads and writes records one at a time
through the [Namify partner API](https://docs.namify.tech/api-overview).

Namify sells domains through SaaS platforms (partners). Its API key belongs to the **partner account**, and
every domain is an order of one of the partner's **customers**. So namewire needs both the key and the
customer whose domains it should manage.

## Set it up

1. In your Namify partner dashboard open **Settings → API Key** and copy a key
   ([docs](https://docs.namify.tech/authentication)). `nk_test_…` keys work in the sandbox, `nk_live_…`
   keys in production.
2. Find the **customer ID** that owns the domains. It's returned when the customer signs up, and
   `GET /api/v1/customers/details?email=…` returns it later.
3. **Activate DNS** once for each domain (`POST /api/v1/dns/activate`). Namify won't read or write records
   until you do, and namewire doesn't do it for you.
4. Run `namewire login namify`, or set the environment variables below.

| Variable | Required | What it is |
| --- | --- | --- |
| `NAMIFY_API_KEY` | yes | The partner API key. |
| `NAMIFY_CUSTOMER_ID` | yes | The customer whose domain orders namewire manages. |
| `NAMIFY_BASE_URL` | no | Overrides the API base URL. By default `nk_test_` keys use `https://dev.namify.host/api/v1` (sandbox) and other keys use `https://namify.host/api/v1`. |

## What works

| | Supported |
| --- | --- |
| List domains | Yes: the customer's domain orders, paged. |
| Read records | A, AAAA, CNAME, MX, TXT, NS, SRV (one API call per type). |
| Create, change, delete | A, AAAA, CNAME, MX, TXT. |
| ALIAS, CAA, NS, SRV writes | No. A plan that needs one is refused before anything is written. |
| CNAME at the root | No. Namify doesn't allow it and has no ALIAS; use `www` and redirect the root. |
| Rehearse a plan (dry run) | No. namewire checks the plan against the list above instead. |
| Nameservers | Read only, from the zone's own NS records at the root. Namify has no nameserver endpoint. |

## Good to know

- Namify records have no IDs. Changes and deletes name the record by its host and current value, so a
  change only ever replaces a value in place. It never moves a record to another name or type.
- Writes are never retried. A write that times out may still have happened: run `namewire status`, then
  make a new plan.
- The lowest TTL is 300 seconds. namewire raises lower TTLs and says so in the plan.
- Records only take effect while the domain uses Namify's nameservers.
- The rate limit is 10 requests per second per key. Reading a zone takes 7 calls (one per record type).
- A domain is found by searching the customer's orders for its exact name. A domain owned by a different
  customer fails with `ZONE_NOT_FOUND`.

## Tests

`npx vitest run packages/providers/namify` runs the unit tests. To run the live contract against the
sandbox, set `NAMEWIRE_LIVE_NAMIFY_API_KEY` (an `nk_test_` key), `NAMEWIRE_LIVE_NAMIFY_CUSTOMER_ID` and
`NAMEWIRE_LIVE_NAMIFY_ZONE` (a domain order of that customer, with DNS activated). Sandbox data is purged
every 24 hours.
