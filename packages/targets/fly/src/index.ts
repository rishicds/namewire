import {
  type Credentials,
  createHttpClient,
  type DnsRecord,
  defineTarget,
  extractMessage,
  isNamewireError,
  NamewireError,
  type Target,
  type TargetStatus,
} from '@rishicds/namewire-core'
import { z } from 'zod'

const Certificate = z.object({
  status: z.string().optional(),
  configured: z.boolean().optional(),
  dns_requirements: z
    .object({
      a: z.array(z.string()).default([]),
      aaaa: z.array(z.string()).default([]),
      cname: z.string().optional(),
    })
    .optional(),
  validation_errors: z.array(z.unknown()).nullish(),
})
type Certificate = z.infer<typeof Certificate>

export interface FlyOptions {
  fetch?: typeof fetch
  backoffMs?: number
}

export function createFly(creds: Credentials, opts: FlyOptions = {}): Target {
  if (!creds.token) throw new NamewireError('NOT_CONFIGURED', 'No Fly.io token yet.')
  const api = createHttpClient({
    service: 'Fly.io',
    baseUrl: 'https://api.machines.dev',
    // `fly tokens create` prints macaroons already prefixed with their scheme ("FlyV1 …").
    headers: { authorization: creds.token.startsWith('FlyV1 ') ? creds.token : `Bearer ${creds.token}` },
    fetch: opts.fetch,
    backoffMs: opts.backoffMs,
    mapError: (status, body) => {
      if (status === 404)
        return new NamewireError('PROVIDER_ERROR', `Fly.io said: ${extractMessage(body) ?? 'not found'}`, {
          details: { status, body },
        })
    },
  })
  const path = (app: string, host: string) =>
    `/v1/apps/${encodeURIComponent(app)}/certificates/${encodeURIComponent(host)}`

  return {
    id: 'fly',
    name: 'Fly.io',
    certificateIssuers: ['letsencrypt.org'],

    async inspect(app, domain, zone) {
      const cert = await api(path(app, domain), Certificate).catch(nullOn404)
      const req = cert?.dns_requirements
      // Apex can't CNAME without flattening, so use the app's IPs once Fly has told us them.
      if (req && domain === zone && req.a.length + req.aaaa.length > 0) {
        const records: DnsRecord[] = [
          ...req.a.map((content) => ({ name: domain, type: 'A' as const, content })),
          ...req.aaaa.map((content) => ({ name: domain, type: 'AAAA' as const, content })),
        ]
        return { attached: true, records }
      }
      // Before attach Fly lists no requirements; every app answers at <app>.fly.dev.
      return {
        attached: !!cert,
        records: [{ name: domain, type: 'CNAME', content: req?.cname ?? `${app}.fly.dev` }],
      }
    },

    async attach(app, domain) {
      await api(`/v1/apps/${encodeURIComponent(app)}/certificates/acme`, Certificate, {
        method: 'POST',
        body: { hostname: domain },
      })
    },

    async detach(app, domain) {
      // "Delete hostname and all certificates": 204, no body. 404: already gone.
      await api(path(app, domain), z.unknown(), { method: 'DELETE' }).catch(nullOn404)
    },

    async verify(app, domain) {
      const cert = await api(`${path(app, domain)}/check`, Certificate, { method: 'POST' }).catch(nullOn404)
      return cert
        ? flyStatus(cert)
        : { state: 'error', message: `${app} has no certificate for ${domain} on Fly.io.` }
    },
  }
}

export function flyStatus(cert: Certificate): TargetStatus {
  if (cert.status === 'active') return { state: 'live' }
  const errors = (cert.validation_errors ?? []).map((e) => extractMessage(e) ?? String(e))
  if (cert.status?.startsWith('pending') || errors.length === 0)
    return {
      state: 'pending',
      message: errors[0] ?? `Fly.io certificate is ${cert.status ?? 'not ready yet'}.`,
    }
  return { state: 'error', message: errors.join('; ') }
}

const nullOn404 = (err: unknown) => {
  if (isNamewireError(err) && (err.details as { status?: number } | undefined)?.status === 404) return null
  throw err
}

export const fly = defineTarget({
  id: 'fly',
  name: 'Fly.io',
  tokenUrl: 'https://fly.io/dashboard/personal/tokens',
  scopes: ['Narrowest: an app-scoped deploy token, `fly tokens create deploy -a <app>`'],
  docsUrl: 'https://fly.io/docs/networking/custom-domain/',
  credentials: [{ key: 'token', label: 'API token', secret: true, env: 'FLY_API_TOKEN' }],
  async detect(dir) {
    const { readFile } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const toml = await readFile(join(dir, 'fly.toml'), 'utf8').catch(() => undefined)
    const app = toml?.match(/^\s*app\s*=\s*["']([^"']+)["']/m)?.[1]
    return app ? { target: 'fly', project: app, confidence: 0.9, reason: 'fly.toml' } : null
  },
  create: (creds) => createFly(creds),
})

export default fly
