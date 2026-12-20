# @rishicds/namewire-provider-porkbun

Porkbun DNS for [namewire](https://github.com/rishicds/namewire). Reads and writes records one at a time
through the Porkbun v3 API, and rehearses every planned change with Porkbun's `dryRun` before you say yes.

## Create the key

1. Open [porkbun.com/account/api](https://porkbun.com/account/api) and create an API key. Copy both the
   **API key** and the **secret key**; the secret is shown once.
2. If offered, limit the key to the domains namewire should manage (and to your IP, if it's static).
3. **Opt each domain in to API access**: Domain Management → Details on the domain → **API Access** on.
   Or turn on **Opt In All Domains** in the account's API settings.
4. Run `namewire login porkbun`, or set `PORKBUN_API_KEY` and `PORKBUN_SECRET_API_KEY`.

## Good to know

- A domain that isn't opted in fails with `API_ACCESS_DISABLED`, even for reads. That's step 3.
- The lowest TTL is 600 seconds; namewire raises lower TTLs and says so in the plan.
- Porkbun has no CNAME flattening at the root. Use an `ALIAS` record there, or point `www` and redirect.
- Records only take effect while the domain uses Porkbun's nameservers.
- Each change is rehearsed on its own. A plan that swaps an A record for a CNAME at the same name may be
  refused by the rehearsal even though the real, ordered apply would succeed.
