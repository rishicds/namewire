# @rishicds/namewire-provider-namecheap

Namecheap DNS for [namewire](https://github.com/rishicds/namewire). Reads and writes host records through
the Namecheap XML API (`namecheap.domains.dns.getHosts` / `setHosts`).

`setHosts` replaces the **whole zone** in one call, so every apply runs: read the zone, merge the plan into
it, write it back, read it again and compare. If the first read fails, nothing is written. Hosts the plan
doesn't touch are sent back exactly as Namecheap returned them, including MX preference, TTL and types
namewire doesn't model (URL redirects, frames, MXE).

## Set up API access

1. **Check you qualify.** Namecheap only turns the API on for accounts with at least 20 domains, at least
   $50 in the account balance, or at least $50 spent in the last 2 years. Otherwise ask Namecheap support.
2. Open **Profile → Tools → Business & Dev Tools → Namecheap API Access**
   ([ap.www.namecheap.com/settings/tools/apiaccess](https://ap.www.namecheap.com/settings/tools/apiaccess/)),
   turn API access **on** and copy the **API key**.
3. Under **Whitelisted IPs**, add the public **IPv4** address of the machine that runs namewire. Namecheap
   refuses calls from any other address, and it doesn't accept IPv6.
4. Run `namewire login namecheap`, or set the variables below.

| Variable              | Value                                                         |
| --------------------- | ------------------------------------------------------------- |
| `NAMECHEAP_API_USER`  | Your Namecheap username                                       |
| `NAMECHEAP_API_KEY`   | The API key                                                   |
| `NAMECHEAP_CLIENT_IP` | The whitelisted public IPv4 of this machine                   |
| `NAMECHEAP_SANDBOX`   | Optional. `1` to use `api.sandbox.namecheap.com` (separate sandbox account and key) |

namewire doesn't look up your IP itself: that would send a request to a third-party service on every run,
and the address only works once you've whitelisted it anyway.

## Capabilities

| | |
| --- | --- |
| DNS records | yes: A, AAAA, CNAME, ALIAS, TXT, MX, CAA, NS |
| ALIAS at the root | yes |
| CNAME flattening | no (use ALIAS) |
| Dry run | no; Namecheap has no validate-only write |
| Lowest TTL | 300 seconds |
| Nameservers, registration | no |

## Good to know

- **Nameservers.** Records only work while the domain uses Namecheap's own nameservers (BasicDNS or
  PremiumDNS). A domain on custom nameservers fails with `ZONE_NOT_FOUND` and says so.
- **Errors.** An IP that isn't whitelisted fails with `IP_NOT_WHITELISTED`. A disabled API or wrong key fails
  with `API_ACCESS_DISABLED` (Namecheap uses one message for both).
- **Mail.** Namecheap keeps MX records only while the domain's mail setting is *Custom MX*. Adding an MX record
  to a domain with no mail setting switches it to Custom MX. On a domain using Namecheap email forwarding or
  Private Email, namewire refuses and asks you to change the setting first.
- **SRV records** can't be written through the API. namewire won't rewrite a zone that has them, because
  writing the zone back would lose them.
- **Concurrent edits.** If the zone changes between namewire's write and its re-read, the apply fails and lists
  the differences. `namewire undo` restores the snapshot taken before the apply.
- **Rate limit.** Namecheap allows about 20 calls a minute. Each apply uses three. Namecheap signals the
  limit with HTTP 405; namewire retries, then fails with `RATE_LIMITED`.
- Record IDs (`HostId`) change on every write, so namewire matches records by name, type and value.
