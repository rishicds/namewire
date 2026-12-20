# @rishicds/namewire-target-netlify

Connects a domain to a [Netlify](https://netlify.com) site. namewire adds it as the site's custom domain, or as
a domain alias if the site already has one. It then writes the DNS records and waits for the certificate.

## Token

1. Create a personal access token at <https://app.netlify.com/user/applications#personal-access-tokens>.
2. Netlify tokens have no narrower scopes, so set a short expiry. Your account must be a Developer or Owner on the team.
3. Save it with `namewire login netlify`, or set `NETLIFY_AUTH_TOKEN`.

## Detection

- `.netlify/state.json` (written by `netlify link`): uses `siteId`, confidence 0.95.
- `netlify.toml` only: confidence 0.6. It holds no site ID, so the CLI asks which site to use.

## Records

- Subdomain: a CNAME to the site's `*.netlify.app` host.
- Apex: an A record to Netlify's load balancer, `75.2.60.5` (from Netlify's external DNS docs).
  High-Performance Edge sites use different values. Read them from the Netlify UI and use paste-records mode.

## Gotchas

- `domain_aliases` replaces the whole list. namewire reads the list, adds your domain and writes it back, so it keeps
  your other aliases.
- `disconnect` and `move` detach the domain as an approved plan step: an alias is dropped from `domain_aliases`
  (the rest are written back), and the primary custom domain is cleared with `custom_domain: null`.
- If you add an apex domain or a `www` subdomain, Netlify also adds the other one. Connect that one too.
- On external DNS, Netlify can ask for a `netlify-challenge` TXT record to prove a subdomain is yours. If that
  happens, namewire shows a clear error. Add the domain once in the Netlify UI, then run `connect` again.
- CAA: if your domain has CAA records, they must allow `letsencrypt.org`.
