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

const Verification = z.object({ type: z.string(), domain: z.string(), value: z.string() })
const ProjectDomain = z.object({
  name: z.string(),
  apexName: z.string(),
  projectId: z.string(),
  verified: z.boolean(),
  verification: z.array(Verification).optional(),
})
const Ranked = <T extends z.ZodType>(value: T) => z.array(z.object({ rank: z.coerce.number(), value }))
const Config = z.object({
  misconfigured: z.boolean(),
  recommendedCNAME: Ranked(z.string()).default([]),
  recommendedIPv4: Ranked(z.array(z.string())).default([]),
})
const ProjectDomains = z.object({ projectDomains: z.array(ProjectDomain) })
const Project = z.object({ name: z.string() })

export interface VercelOptions {
  fetch?: typeof fetch
  backoffMs?: number
}

export function createVercel(creds: Credentials, opts: VercelOptions = {}): Target {
  if (!creds.token) throw new NamewireError('NOT_CONFIGURED', 'No Vercel token yet.')
  const api = createHttpClient({
    service: 'Vercel',
    baseUrl: 'https://api.vercel.com',
    headers: { authorization: `Bearer ${creds.token}` },
    fetch: opts.fetch,
    backoffMs: opts.backoffMs,
    mapError: (status, body) => {
      const said = `Vercel said: ${extractMessage(body) ?? `HTTP ${status}`}`
      if (status === 404) return new NamewireError('PROVIDER_ERROR', said, { details: { status, body } })
      if (status === 409)
        return new NamewireError('CONFLICT', said, {
          fix: 'The domain is attached to another Vercel project. Remove it there first, or connect that project instead.',
          details: body,
        })
    },
  })
  const team = { teamId: creds.teamId || undefined }
  const e = encodeURIComponent
  const projectDomain = (project: string, domain: string) =>
    orNull(api(`/v9/projects/${e(project)}/domains/${e(domain)}`, ProjectDomain, { query: team }))
  const config = (project: string, domain: string) =>
    api(`/v6/domains/${e(domain)}/config`, Config, { query: { ...team, projectIdOrName: project } })

  /** Best effort: which other project holds the domain. attach's 409 is the backstop. */
  async function owner(domain: string, zone: string): Promise<string | undefined> {
    try {
      const { projectDomains } = await api(`/v1/domains/${e(zone)}/project-domains`, ProjectDomains, {
        query: { ...team, limit: 100 },
      })
      const id = projectDomains.find((d) => d.name === domain)?.projectId
      if (!id) return undefined
      return (await orNull(api(`/v9/projects/${e(id)}`, Project, { query: team })))?.name ?? id
    } catch {
      return undefined
    }
  }

  return {
    id: 'vercel',
    name: 'Vercel',
    // Vercel's CAA guide: custom CAA records must allow `0 issue "letsencrypt.org"`.
    certificateIssuers: ['letsencrypt.org'],

    async inspect(project, domain, zone) {
      const [pd, cfg] = await Promise.all([projectDomain(project, domain), config(project, domain)])
      const apex = domain === zone
      const records: DnsRecord[] = [pointing(domain, apex, cfg)]
      // Only shown when the domain is also claimed elsewhere on Vercel; it lives at `_vercel.<apex>`.
      if (pd && !pd.verified)
        for (const v of pd.verification ?? [])
          if (v.type === 'TXT') records.push({ name: v.domain, type: 'TXT', content: v.value })
      return { attached: !!pd, records, ownedBy: pd ? undefined : await owner(domain, zone) }
    },

    async attach(project, domain) {
      await api(`/v10/projects/${e(project)}/domains`, ProjectDomain, {
        method: 'POST',
        query: team,
        body: { name: domain },
      })
    },

    async detach(project, domain) {
      // DELETE /v9/projects/{idOrName}/domains/{domain}. 404: already gone, which is the goal.
      await orNull(
        api(`/v9/projects/${e(project)}/domains/${e(domain)}`, z.unknown(), {
          method: 'DELETE',
          query: team,
        }),
      ).catch((err) => {
        if (isNamewireError(err) && err.code === 'CONFLICT')
          throw new NamewireError('CONFLICT', err.message, {
            fix: 'Vercel is transferring this project to another team. Wait for the transfer to finish, then run the command again.',
            details: err.details,
          })
        throw err
      })
    },

    async verify(project, domain) {
      const pd = await projectDomain(project, domain)
      if (!pd) return { state: 'error', message: `${domain} is not attached to ${project} on Vercel.` }
      if (!pd.verified) {
        const verified = await api(`/v9/projects/${e(project)}/domains/${e(domain)}/verify`, ProjectDomain, {
          method: 'POST',
          query: team,
        }).then(
          (r) => r.verified,
          () => false,
        )
        if (!verified)
          return { state: 'pending', message: 'Vercel has not seen the verification TXT record yet.' }
      }
      const cfg = await config(project, domain)
      return cfg.misconfigured
        ? { state: 'pending', message: 'Vercel does not see the DNS records yet.' }
        : { state: 'live' }
    },
  }
}

function pointing(domain: string, apex: boolean, cfg: z.infer<typeof Config>): DnsRecord {
  const top = <T extends { rank: number }>(xs: T[]) => xs.toSorted((a, b) => a.rank - b.rank)[0]
  // Per-project values now: never fall back to a hard-coded cname.vercel-dns.com.
  const content = apex ? top(cfg.recommendedIPv4)?.value[0] : top(cfg.recommendedCNAME)?.value
  if (!content)
    throw new NamewireError('PROVIDER_ERROR', `Vercel returned no recommended record for ${domain}.`)
  return { name: domain, type: apex ? 'A' : 'CNAME', content }
}

const orNull = <T>(p: Promise<T>): Promise<T | null> =>
  p.catch((err) => {
    if (isNamewireError(err) && (err.details as { status?: number } | undefined)?.status === 404) return null
    throw err
  })

export const vercel = defineTarget({
  id: 'vercel',
  name: 'Vercel',
  tokenUrl: 'https://vercel.com/account/settings/tokens',
  scopes: ['Scope: only the team that owns the project', 'Expiration: your choice'],
  docsUrl: 'https://vercel.com/docs/domains',
  credentials: [
    { key: 'token', label: 'Access token', secret: true, env: 'VERCEL_TOKEN' },
    { key: 'teamId', label: 'Team ID (team projects only)', env: 'VERCEL_TEAM_ID', optional: true },
  ],
  async detect(dir) {
    const { readFile } = await import('node:fs/promises')
    const { basename, join } = await import('node:path')
    const linked = await readFile(join(dir, '.vercel', 'project.json'), 'utf8')
      .then((t) => JSON.parse(t) as { projectId?: string })
      .catch(() => undefined)
    if (linked?.projectId)
      return { target: 'vercel', project: linked.projectId, confidence: 0.95, reason: '.vercel/project.json' }
    const config = await readFile(join(dir, 'vercel.json'), 'utf8').catch(() => undefined)
    return config === undefined
      ? null
      : { target: 'vercel', project: basename(dir), confidence: 0.6, reason: 'vercel.json' }
  },
  create: (creds) => createVercel(creds),
})

export default vercel
