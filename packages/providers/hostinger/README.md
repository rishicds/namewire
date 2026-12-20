# @rishicds/namewire-provider-hostinger

Hostinger DNS for [namewire](https://github.com/rishicds/namewire). Every change touches exactly one record
value: it adds one value, changes one value, or deletes one value. Records that the plan doesn't name are never
rewritten.

## Create the token

1. In hPanel, open **Account → API** ([hpanel.hostinger.com/profile/api](https://hpanel.hostinger.com/profile/api))
   and create a new token.
2. Give it an expiry date. Hostinger tokens can't be limited to DNS: each one has the same access as your
   account.
3. Run `namewire login hostinger`, or set `HOSTINGER_API_TOKEN`.

| Credential | Env var               |
| ---------- | --------------------- |
| API token  | `HOSTINGER_API_TOKEN` |

## What it can do

| Capability     | Value | Notes                                                                        |
| -------------- | ----- | ---------------------------------------------------------------------------- |
| DNS records    | yes   | A, AAAA, CNAME, ALIAS, TXT, MX, CAA, NS, SRV                                 |
| Dry run        | yes   | Checks planned records with Hostinger's validate endpoint while planning     |
| ALIAS          | yes   |                                                                              |
| Apex CNAME     | no    | Use ALIAS at the root                                                        |
| Minimum TTL    | 300 s | Hostinger doesn't publish a minimum, so namewire raises lower TTLs to 300 s  |
| Register / NS  | no    |                                                                              |

## How writes work

- Each change uses the matching Hostinger endpoint:
  - A create uses `POST /api/dns/v1/zones/{domain}/records`, which only adds a value.
  - An update uses `PATCH .../records`, which replaces the one value it is given.
  - A delete uses `DELETE /api/dns/v1/zones/{domain}` with a filter that always includes the value.
- namewire never uses `PUT /api/dns/v1/zones/{domain}`. Hostinger has deprecated it, and its `overwrite`
  flag defaults to `true`, which replaces every value at that name and type. The validate call made while
  planning sends `overwrite: false`. That call writes nothing.
- After writing, namewire reads the zone again until it shows the plan. Hostinger accepts changes and saves
  them a few seconds later, so namewire checks for up to about 30 seconds. If a planned change is missing,
  or any other record has disappeared, the apply fails and says what it found.

## Good to know

- **Nameservers.** Records only take effect while the domain uses Hostinger's nameservers
  (`*.dns-parking.com`). For domains registered at Hostinger, namewire checks this while planning and stops
  if it finds other nameservers. Domains registered elsewhere can't be checked through the API.
- **Only registered domains are listed.** Hostinger's API lists the domains registered with it. A domain
  registered elsewhere that uses a Hostinger DNS zone still works, but it doesn't appear in the domain list.
- **One TTL per name and type.** Hostinger applies one TTL to every value of a name and type. If other values
  already share the name and type (for example SPF next to a new verification TXT at the root), namewire
  keeps the existing TTL so it doesn't change them. It also skips an update that only changes the TTL of such
  a value.
- **Mail placeholders.** On a domain without real mail records, Hostinger adds placeholder anti-spoofing
  records: a null MX, a reject-all SPF and a DMARC record. Adding an MX, SPF or DKIM record makes Hostinger
  remove these placeholders. namewire expects this and doesn't report it as a failure.
- **Disabled records.** Records disabled in hPanel aren't served, so namewire doesn't list them. Hostinger
  refuses to change a name and type that has a disabled value. namewire shows this as a `CONFLICT` and tells
  you to enable or delete that record in hPanel.
- **Rate limit.** Hostinger allows about 90 requests a minute (`RateLimit-Policy: "api";q=90;w=60`).
  namewire waits as long as `Retry-After` says, but repeated bursts can get your IP blocked for a while.
- **Snapshots.** Hostinger also keeps zone snapshots in hPanel. namewire doesn't use them; it takes its own
  snapshot before every apply.

## Live contract test

```bash
NAMEWIRE_LIVE_HOSTINGER_API_TOKEN=… NAMEWIRE_LIVE_HOSTINGER_ZONE=throwaway.example npx vitest run packages/providers/hostinger
```
