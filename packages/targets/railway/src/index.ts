import {
  type Credentials,
  createHttpClient,
  type DnsRecord,
  defineTarget,
  isNamewireError,
  NamewireError,
  type Target,
  type TargetStatus,
} from '@rishicds/namewire-core'
import { z } from 'zod'

const ENDPOINT = 'https://backboard.railway.com/graphql/v2'

// Field names checked against the live schema (introspection) and Railway's own CLI queries.
const DnsRecords = z.object({
  fqdn: z.string(),
  recordType: z.string(),
  requiredValue: z.string(),
  status: z.string(),
  zone: z.string(),
})
const CustomDomain = z.object({
  id: z.string(),
  domain: z.string(),
  deletedAt: z.string().nullish(),
  status: z.object({
    verified: z.boolean(),
    verificationDnsHost: z.string().nullish(),
    verificationToken: z.string().nullish(),
    certificateStatus: z.string(),
    certificateErrorMessage: z.string().nullish(),
    dnsRecords: z.array(DnsRecords),
  }),
})
type CustomDomain = z.infer<typeof CustomDomain>

const ENVIRONMENTS = `query RailwayEnvironments($projectId: String!) {
  environments(projectId: $projectId) { edges { node { id name } } }
}`
const Environments = z.object({
  environments: z.object({
    edges: z.array(z.object({ node: z.object({ id: z.string(), name: z.string() }) })),
  }),
})
const DOMAINS = `query RailwayDomains($projectId: String!, $environmentId: String!, $serviceId: String!) {
  domains(projectId: $projectId, environmentId: $environmentId, serviceId: $serviceId) {
    customDomains {
      id domain deletedAt
      status {
        verified verificationDnsHost verificationToken certificateStatus certificateErrorMessage
        dnsRecords { fqdn recordType requiredValue status zone }
      }
    }
  }
}`
const Domains = z.object({ domains: z.object({ customDomains: z.array(CustomDomain) }) })
const CREATE = `mutation RailwayCustomDomainCreate($input: CustomDomainCreateInput!) {
  customDomainCreate(input: $input) { id }
}`
const DELETE = `mutation RailwayCustomDomainDelete($id: String!) { customDomainDelete(id: $id) }`

const GraphqlErrors = z.array(z.object({ message: z.string() }).loose())

export interface RailwayOptions {
  fetch?: typeof fetch
  backoffMs?: number
}

export function createRailway(creds: Credentials, opts: RailwayOptions = {}): Target {
  if (!creds.token) throw new NamewireError('NOT_CONFIGURED', 'No Railway token yet.')
  const http = createHttpClient({
    service: 'Railway',
    baseUrl: ENDPOINT,
    headers: { authorization: `Bearer ${creds.token}` },
    fetch: opts.fetch,
    backoffMs: opts.backoffMs,
    // 400s (parse/validation) carry the same `errors` array as the 200s below.
    mapError: (_status, body) => {
      const errors = GraphqlErrors.safeParse((body as { errors?: unknown } | undefined)?.errors)
      if (errors.success && errors.data.length) return railwayError(errors.data)
    },
  })

  /** Railway answers failed queries with HTTP 200 and an `errors` array. */
  async function gql<S extends z.ZodType>(query: string, variables: object, data: S): Promise<z.infer<S>> {
    const res = await http(ENDPOINT, z.object({ data: z.unknown(), errors: GraphqlErrors.optional() }), {
      method: 'POST',
      body: { query, variables },
    })
    if (res.errors?.length) throw railwayError(res.errors)
    const parsed = data.safeParse(res.data)
    if (!parsed.success)
      throw new NamewireError('PROVIDER_ERROR', "Railway returned a response namewire doesn't understand.", {
        details: parsed.error.issues.slice(0, 3),
      })
    return parsed.data
  }

  async function service(project: string) {
    const [projectId, serviceId, environment = 'production', ...rest] = project.split('/')
    if (!projectId || !serviceId || rest.length)
      throw new NamewireError('VALIDATION', `"${project}" is not a Railway project namewire can use.`, {
        fix: 'Give it as <projectId>/<serviceId>, or <projectId>/<serviceId>/<environment> for an environment other than production. Both IDs are in the service’s Settings page, or run `railway link` in the repo.',
      })
    const envs = (await gql(ENVIRONMENTS, { projectId }, Environments)).environments.edges.map((e) => e.node)
    const env = envs.find((e) => e.id === environment || e.name === environment)
    if (!env)
      throw new NamewireError(
        'VALIDATION',
        `Railway project ${projectId} has no environment "${environment}".`,
        {
          fix: `Add the environment as a third part: ${projectId}/${serviceId}/<environment>. It has: ${envs.map((e) => e.name).join(', ')}.`,
        },
      )
    return { projectId, serviceId, environmentId: env.id }
  }

  async function find(project: string, domain: string): Promise<CustomDomain | undefined> {
    const ids = await service(project)
    const { customDomains } = (await gql(DOMAINS, ids, Domains)).domains
    return customDomains.find((d) => d.domain.toLowerCase() === domain && !d.deletedAt)
  }

  return {
    id: 'railway',
    name: 'Railway',
    // Railway's domain docs: "We provide Let's Encrypt SSL certificates using RSA-2048 keys."
    certificateIssuers: ['letsencrypt.org'],

    async inspect(project, domain, zone) {
      const cd = await find(project, domain)
      // Railway makes a per-domain CNAME target (`g05ns7.up.railway.app`) when the domain is added,
      // so nothing can be read before attach. Apply then returns a follow-up plan with the records.
      if (!cd)
        return {
          attached: false,
          records: [],
          warnings: [
            'Railway gives each domain its own address only after the domain is added, so namewire adds it first and then shows a second plan with the DNS records.',
          ],
        }
      return { attached: true, records: required(cd, zone) }
    },

    async attach(project, domain) {
      const ids = await service(project)
      await gql(CREATE, { input: { domain, ...ids } }, z.unknown())
    },

    async detach(project, domain) {
      const cd = await find(project, domain)
      if (!cd) return
      await gql(DELETE, { id: cd.id }, z.unknown()).catch((err) => {
        if (!isNotFound(err)) throw err
      })
    },

    async verify(project, domain) {
      const cd = await find(project, domain)
      if (!cd) return { state: 'error', message: `${domain} is not on Railway service ${project}.` }
      return railwayStatus(cd)
    },
  }
}

/** The records Railway reports for the domain, plus its ownership TXT. Docs: both are required. */
function required(cd: CustomDomain, zone: string): DnsRecord[] {
  const name = (n: string) => n.toLowerCase().replace(/\.$/, '')
  const records: DnsRecord[] = []
  for (const r of cd.status.dnsRecords) {
    const type = r.recordType.replace('DNS_RECORD_TYPE_', '')
    if (type === 'A' || type === 'CNAME' || type === 'TXT')
      records.push({
        name: name(r.fqdn),
        type,
        content: type === 'TXT' ? r.requiredValue : name(r.requiredValue),
      })
  }
  const { verificationDnsHost: host, verificationToken: token } = cd.status
  if (host && token) {
    // The host comes as `_railway-verify.app` or fully qualified; the token with or without its prefix
    // (Railway's CLI normalises it the same way).
    const base = cd.status.dnsRecords[0]?.zone ?? zone
    const h = name(host)
    const fq = h === base || h.endsWith(`.${base}`) || h.endsWith(`.${zone}`) ? h : `${h}.${base}`
    const content = `railway-verify=${token.replace(/^(railway-verify=)+/, '')}`
    if (!records.some((r) => r.type === 'TXT' && r.name === fq))
      records.push({ name: fq, type: 'TXT', content })
  }
  return records
}

export function railwayStatus(cd: CustomDomain): TargetStatus {
  const { verified, certificateStatus, certificateErrorMessage } = cd.status
  if (certificateStatus === 'CERTIFICATE_STATUS_TYPE_ISSUE_FAILED')
    return {
      state: 'error',
      message: certificateErrorMessage ?? 'Railway could not issue the HTTPS certificate.',
    }
  if (!verified) return { state: 'pending', message: 'Railway has not seen the ownership TXT record yet.' }
  if (certificateStatus === 'CERTIFICATE_STATUS_TYPE_VALID') return { state: 'live' }
  if (cd.status.dnsRecords.some((r) => r.status === 'DNS_RECORD_STATUS_REQUIRES_UPDATE'))
    return { state: 'pending', message: 'Railway does not see the DNS records yet.' }
  return { state: 'pending', message: 'Railway is issuing the HTTPS certificate.' }
}

function railwayError(errors: z.infer<typeof GraphqlErrors>): NamewireError {
  const said = errors.map((e) => e.message).join('; ')
  const message = `Railway said: ${said}`
  const details = { errors }
  if (/not authori[sz]ed|unauthori[sz]ed|unauthenticated|invalid token/i.test(said))
    return new NamewireError('AUTH_FAILED', message, {
      fix: 'Railway rejected the token or it cannot see this project. Use an account token, or a workspace token for the workspace that owns the project, then run `namewire login railway`.',
      details,
    })
  if (/rate.?limit|too many requests/i.test(said))
    return new NamewireError('RATE_LIMITED', message, { details })
  if (/not found/i.test(said))
    return new NamewireError('PROVIDER_ERROR', message, {
      fix: 'Check the project ID and service ID (<projectId>/<serviceId>) in the service’s Settings page on Railway.',
      details: { status: 404, ...details },
    })
  if (/already|in use|taken|not available/i.test(said))
    return new NamewireError('CONFLICT', message, {
      fix: 'The domain is on another Railway service. Remove it there first, or connect that service instead.',
      details,
    })
  return new NamewireError('PROVIDER_ERROR', message, { details })
}

const isNotFound = (err: unknown) =>
  isNamewireError(err) && (err.details as { status?: number } | undefined)?.status === 404

export const railway = defineTarget({
  id: 'railway',
  name: 'Railway',
  tokenUrl: 'https://railway.com/account/tokens',
  scopes: [
    'Workspace: only the workspace that owns the project (a workspace token, not "No workspace")',
    'Project tokens do not work here: they use a different header and are not supported yet',
  ],
  docsUrl: 'https://docs.railway.com/networking/domains/working-with-domains',
  credentials: [
    { key: 'token', label: 'Account or workspace token', secret: true, env: 'RAILWAY_API_TOKEN' },
  ],
  async detect(dir) {
    const { readFile } = await import('node:fs/promises')
    const { homedir } = await import('node:os')
    const { join, resolve } = await import('node:path')
    // `railway link` keeps the IDs in ~/.railway/config.json, keyed by folder. Read only that entry.
    const linked = await readFile(join(homedir(), '.railway', 'config.json'), 'utf8')
      .then(
        (t) =>
          (
            JSON.parse(t) as {
              projects?: Record<string, { project?: string; service?: string; environment?: string }>
            }
          ).projects?.[resolve(dir)],
      )
      .catch(() => undefined)
    if (linked?.project && linked.service)
      return {
        target: 'railway',
        project: [linked.project, linked.service, linked.environment].filter(Boolean).join('/'),
        confidence: 0.9,
        reason: 'railway link',
      }
    for (const file of ['railway.json', 'railway.toml']) {
      const found = await readFile(join(dir, file), 'utf8').then(
        () => true,
        () => false,
      )
      // Config-as-code files hold no IDs, so the CLI asks for <projectId>/<serviceId>.
      if (found) return { target: 'railway', project: '', confidence: 0.5, reason: file }
    }
    return null
  },
  create: (creds) => createRailway(creds),
})

export default railway
