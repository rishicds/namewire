import {
  type Credentials,
  createHttpClient,
  type DnsRecord,
  defineTarget,
  extractMessage,
  isNamewireError,
  NamewireError,
  type Target,
} from '@rishicds/namewire-core'
import { z } from 'zod'

const Site = z.object({
  name: z.string(),
  // Not in Netlify's OpenAPI spec but returned by the API; `name` is the fallback.
  default_domain: z.string().optional(),
  custom_domain: z.string().nullish(),
  domain_aliases: z.array(z.string()).nullish(),
})
const Cert = z.object({ state: z.string().optional(), domains: z.array(z.string()).nullish() })

/** Netlify's documented load balancer for apex domains on external DNS. */
export const NETLIFY_APEX_IP = '75.2.60.5'

export interface NetlifyOptions {
  fetch?: typeof fetch
  backoffMs?: number
}

export function createNetlify(creds: Credentials, opts: NetlifyOptions = {}): Target {
  if (!creds.token) throw new NamewireError('NOT_CONFIGURED', 'No Netlify token yet.')
  const api = createHttpClient({
    service: 'Netlify',
    baseUrl: 'https://api.netlify.com/api/v1',
    headers: { authorization: `Bearer ${creds.token}` },
    fetch: opts.fetch,
    backoffMs: opts.backoffMs,
    mapError: (status, body) => {
      const said = `Netlify said: ${extractMessage(body) ?? `HTTP ${status}`}`
      if (status === 404) return new NamewireError('PROVIDER_ERROR', said, { details: { status, body } })
      if (status === 422 && /verif|txt|challenge/i.test(said))
        return new NamewireError('VALIDATION', said, {
          fix: 'Netlify wants proof you own this domain. Add the domain once in the Netlify UI (Domain management) to see the netlify-challenge TXT record, then run connect again.',
          details: body,
        })
      if (status === 422 && /already|taken|in use/i.test(said))
        return new NamewireError('CONFLICT', said, {
          fix: 'The domain is on another Netlify site. Remove it there first, or connect that site instead.',
          details: body,
        })
    },
  })
  const site = (id: string) => api(`/sites/${encodeURIComponent(id)}`, Site)
  const domainsOf = (s: z.infer<typeof Site>) =>
    [s.custom_domain, ...(s.domain_aliases ?? [])].filter(Boolean)

  return {
    id: 'netlify',
    name: 'Netlify',
    // Netlify-managed certificates come from Let's Encrypt.
    certificateIssuers: ['letsencrypt.org'],

    async inspect(siteId, domain, zone) {
      const s = await site(siteId)
      const record: DnsRecord =
        domain === zone
          ? { name: domain, type: 'A', content: NETLIFY_APEX_IP }
          : { name: domain, type: 'CNAME', content: s.default_domain ?? `${s.name}.netlify.app` }
      return { attached: domainsOf(s).includes(domain), records: [record] }
    },

    async attach(siteId, domain) {
      const s = await site(siteId)
      if (domainsOf(s).includes(domain)) return
      // domain_aliases replaces the whole list: write back what was there plus ours.
      const body = s.custom_domain
        ? { domain_aliases: [...(s.domain_aliases ?? []), domain] }
        : { custom_domain: domain }
      await api(`/sites/${encodeURIComponent(siteId)}`, Site, { method: 'PATCH', body })
    },

    async detach(siteId, domain) {
      const s = await site(siteId)
      // Same PATCH as attach: domain_aliases replaces the whole list, so write back the others.
      const body =
        s.custom_domain === domain
          ? { custom_domain: null }
          : (s.domain_aliases ?? []).includes(domain)
            ? { domain_aliases: (s.domain_aliases ?? []).filter((d) => d !== domain) }
            : undefined
      if (body) await api(`/sites/${encodeURIComponent(siteId)}`, Site, { method: 'PATCH', body })
    },

    async verify(siteId, domain) {
      if (!domainsOf(await site(siteId)).includes(domain))
        return { state: 'error', message: `${domain} is not attached to this Netlify site.` }
      const cert = await api(`/sites/${encodeURIComponent(siteId)}/ssl`, Cert).catch((err) => {
        if (isNamewireError(err) && (err.details as { status?: number } | undefined)?.status === 404)
          return null
        throw err
      })
      return cert?.state === 'issued' && cert.domains?.includes(domain)
        ? { state: 'live' }
        : { state: 'pending', message: 'Netlify is still issuing the HTTPS certificate.' }
    },
  }
}

export const netlify = defineTarget({
  id: 'netlify',
  name: 'Netlify',
  tokenUrl: 'https://app.netlify.com/user/applications#personal-access-tokens',
  scopes: ['Personal access token (Netlify has no narrower scope); set an expiry'],
  docsUrl: 'https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/',
  credentials: [{ key: 'token', label: 'Personal access token', secret: true, env: 'NETLIFY_AUTH_TOKEN' }],
  async detect(dir) {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const state = await readFile(join(dir, '.netlify', 'state.json'), 'utf8')
      .then((t) => JSON.parse(t) as { siteId?: string })
      .catch(() => undefined)
    if (state?.siteId)
      return { target: 'netlify', project: state.siteId, confidence: 0.95, reason: '.netlify/state.json' }
    const toml = await readFile(join(dir, 'netlify.toml'), 'utf8').catch(() => undefined)
    return toml === undefined
      ? null
      : { target: 'netlify', project: '', confidence: 0.6, reason: 'netlify.toml' }
  },
  create: (creds) => createNetlify(creds),
})

export default netlify
