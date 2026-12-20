# @rishicds/namewire-target-vercel

Connects a domain to a [Vercel](https://vercel.com) project. namewire adds the domain to the project
through the REST API, reads the exact records that project wants, writes them at your DNS host and waits for HTTPS.

## Token

1. Create a token at <https://vercel.com/account/settings/tokens>.
2. **Scope:** choose only the team that owns the project. Give it an expiry.
3. Save it with `namewire login vercel`, or set `VERCEL_TOKEN`.
4. Team projects also need the team ID (`VERCEL_TEAM_ID`). It is the `orgId` in `.vercel/project.json` when it starts with `team_`.

## Detection

- `.vercel/project.json` (written by `vercel link`): uses `projectId`, confidence 0.95.
- `vercel.json` only: uses the folder name as the project name, confidence 0.6, so the CLI asks you to confirm it.

## Gotchas

- CNAME and A targets are per project now. namewire reads `recommendedCNAME` / `recommendedIPv4` from
  `GET /v6/domains/{domain}/config`. It never hard-codes `cname.vercel-dns.com`.
- If the domain is also claimed somewhere else on Vercel, the project gets a `_vercel` TXT challenge only after
  the domain is attached. namewire then shows a second, short plan with that TXT record.
- If another project already has the domain, namewire stops and names that project. It never moves the domain.
- `disconnect` and `move` detach the domain from the old project with
  `DELETE /v9/projects/{idOrName}/domains/{domain}`, as an approved plan step. Already removed counts as done.
- CAA: if your domain has CAA records, they must allow `letsencrypt.org`.
- Before the domain is attached, namewire guesses whether it is an apex domain (`shop.com`, `shop.co.uk`) from the name.
