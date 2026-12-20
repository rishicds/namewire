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

// Shapes from https://api-docs.render.com (retrieve-service, list-services, *-custom-domain).
const Service = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  serviceDetails: z.object({ url: z.string().optional() }).optional(),
})
type Service = z.infer<typeof Service>
const ServiceList = z.array(z.object({ service: Service }))
const CustomDomain = z.object({
  name: z.string(),
  verificationStatus: z.enum(['verified', 'unverified']),
})

/** Render's load balancer IP for a root domain whose DNS host has no ALIAS/ANAME (render.com/docs/configure-other-dns). */
export const RENDER_APEX_IP = '216.24.57.1'

/** Only these service types answer on a public onrender.com host. */
const PUBLIC_TYPES = new Set(['web_service', 'static_site'])

export interface RenderOptions {
  fetch?: typeof fetch
  backoffMs?: number
}

export function createRender(creds: Credentials, opts: RenderOptions = {}): Target {
  if (!creds.apiKey) throw new NamewireError('NOT_CONFIGURED', 'No Render API key yet.')
  const api = createHttpClient({
    service: 'Render',
    baseUrl: 'https://api.render.com/v1',
    headers: { authorization: `Bearer ${creds.apiKey}` },
    fetch: opts.fetch,
    backoffMs: opts.backoffMs,
    mapError: (status, body) => {
      const said = `Render said: ${extractMessage(body) ?? `HTTP ${status}`}`
      if (status === 404)
        return new NamewireError('PROVIDER_ERROR', said, {
          fix: "Check the service ID (srv-…, shown in the service's dashboard URL) and that the API key belongs to the workspace that owns it.",
          details: { status, body },
        })
      if (status === 403)
        return new NamewireError('AUTH_FAILED', said, {
          fix: 'The key cannot change this service. Create a key with Read & write on Services in the workspace that owns it, then run `namewire login render`.',
          details: body,
        })
      if (status === 402)
        return new NamewireError('PROVIDER_ERROR', said, {
          fix: "Render wants payment details before adding this domain. Add them under Billing in the Render dashboard; domains past your plan's included ones are billed.",
          details: body,
        })
      if (status === 409 || (status === 400 && /already|exists|in use|taken/i.test(said)))
        return new NamewireError('CONFLICT', said, {
          fix: 'The domain is on another Render service. Remove it there first, or connect that service instead.',
          details: body,
        })
    },
  })
  const e = encodeURIComponent

  /** Accepts the service ID (`srv-…`) or its exact name. */
  async function service(project: string): Promise<Service> {
    if (project.startsWith('srv-')) return api(`/services/${e(project)}`, Service)
    const list = await api('/services', ServiceList, { query: { name: project, limit: 100 } })
    const matches = list.map((x) => x.service).filter((s) => s.name === project)
    if (matches.length === 1 && matches[0]) return matches[0]
    throw new NamewireError(
      'PROVIDER_ERROR',
      matches.length
        ? `${matches.length} Render services are named ${project}.`
        : `No Render service named ${project}.`,
      { fix: "Use the service ID instead (srv-…, shown in the service's dashboard URL)." },
    )
  }
  const serviceId = async (project: string) =>
    project.startsWith('srv-') ? project : (await service(project)).id
  const customDomain = (id: string, domain: string) =>
    orNull(api(`/services/${e(id)}/custom-domains/${e(domain)}`, CustomDomain))

  return {
    id: 'render',
    name: 'Render',
    // render.com/docs/custom-domains: CAA must allow Let's Encrypt and Google Trust Services.
    certificateIssuers: ['letsencrypt.org', 'pki.goog'],

    async inspect(project, domain, zone) {
      const s = await service(project)
      const host = s.serviceDetails?.url?.replace(/^https?:\/\//, '').replace(/[/:].*$/, '')
      if (!PUBLIC_TYPES.has(s.type) || !host)
        throw new NamewireError(
          'VALIDATION',
          `${s.name} is a Render ${s.type}, which has no public address.`,
          {
            fix: 'Render only serves custom domains on web services and static sites. Connect one of those instead.',
          },
        )
      const record: DnsRecord =
        domain === zone
          ? { name: domain, type: 'A', content: RENDER_APEX_IP }
          : { name: domain, type: 'CNAME', content: host }
      return {
        attached: !!(await customDomain(s.id, domain)),
        records: [record],
        warnings: redirectNote(domain, zone),
      }
    },

    async attach(project, domain) {
      // 201 returns an array: the domain plus the www/root redirect Render adds with it.
      await api(`/services/${e(await serviceId(project))}/custom-domains`, z.unknown(), {
        method: 'POST',
        body: { name: domain },
      })
    },

    async detach(project, domain) {
      // 204 on success; 404 means already gone, which is the goal.
      await orNull(
        api(`/services/${e(await serviceId(project))}/custom-domains/${e(domain)}`, z.unknown(), {
          method: 'DELETE',
        }),
      )
    },

    async verify(project, domain) {
      const id = await serviceId(project)
      const d = await customDomain(id, domain)
      if (!d) return { state: 'error', message: `${domain} is not attached to ${project} on Render.` }
      if (d.verificationStatus === 'verified') return { state: 'live' }
      // 202, no body: Render re-checks DNS in the background. Best effort.
      await api(`/services/${e(id)}/custom-domains/${e(domain)}/verify`, z.unknown(), {
        method: 'POST',
      }).catch(() => undefined)
      return { state: 'pending', message: 'Render has not seen the DNS records yet.' }
    },
  }
}

/** Render adds the www/root partner of a domain as a redirect (render.com/docs/custom-domains). */
function redirectNote(domain: string, zone: string): string[] {
  if (domain === zone)
    return [
      `Render also adds www.${zone}, redirecting to ${zone}. Connect www.${zone} too for that redirect to work.`,
    ]
  if (domain === `www.${zone}`)
    return [
      `Render also adds ${zone}, redirecting to ${domain}. Connect ${zone} too for that redirect to work.`,
    ]
  return []
}

const orNull = <T>(p: Promise<T>): Promise<T | null> =>
  p.catch((err) => {
    if (isNamewireError(err) && (err.details as { status?: number } | undefined)?.status === 404) return null
    throw err
  })

export const render = defineTarget({
  id: 'render',
  name: 'Render',
  tokenUrl: 'https://dashboard.render.com/u/settings?add-api-key',
  scopes: [
    'Workspace: only the one that owns the service',
    'Services: Read & write (custom domains belong to the service; Render has no narrower permission)',
  ],
  docsUrl: 'https://render.com/docs/custom-domains',
  credentials: [{ key: 'apiKey', label: 'API key', secret: true, env: 'RENDER_API_KEY' }],
  async detect(dir) {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const yaml = await readFile(join(dir, 'render.yaml'), 'utf8').catch(() => undefined)
    if (yaml === undefined) return null
    // First `name:` inside the top-level `services:` block. Names are not IDs, hence 0.6.
    const services = yaml.split(/^services:\s*$/m)[1]?.split(/^\S/m)[0]
    const name = services?.match(/^\s*-?\s*name:\s*["']?([^"'\s#]+)/m)?.[1] ?? ''
    return { target: 'render', project: name, confidence: 0.6, reason: 'render.yaml' }
  },
  create: (creds) => createRender(creds),
})

export default render
