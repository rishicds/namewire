import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createRailway, railway } from '../src/index.ts'

type Reply = { status?: number; body: unknown }
type Call = { op: string; variables: Record<string, unknown>; headers: Record<string, string> }

/** A fetch that answers GraphQL by operation name and records every call. */
function fakeGraphql(ops: Record<string, Reply | ((v: Record<string, unknown>) => Reply)>) {
  const calls: Call[] = []
  const fn = (async (input: URL | RequestInfo, init?: RequestInit) => {
    expect(String(input)).toBe('https://backboard.railway.com/graphql/v2')
    const { query, variables } = JSON.parse(String(init?.body)) as {
      query: string
      variables: Record<string, unknown>
    }
    const op = query.match(/^\s*(?:query|mutation)\s+(\w+)/)?.[1] ?? '?'
    calls.push({ op, variables, headers: init?.headers as Record<string, string> })
    const r = ops[op]
    const { status = 200, body } = typeof r === 'function' ? r(variables) : (r ?? { body: notFound(op) })
    return new Response(JSON.stringify(body), { status })
  }) as typeof fetch
  return Object.assign(fn, { calls })
}

const gqlError = (message: string, code = 'INTERNAL_SERVER_ERROR') => ({
  errors: [{ message, extensions: { code }, traceId: '1' }],
  data: null,
})
const notFound = (what: string) => gqlError(`${what} not found`)

const environments = {
  body: {
    data: {
      environments: {
        edges: [
          { node: { id: 'env_staging', name: 'staging' } },
          { node: { id: 'env_prod', name: 'production' } },
        ],
      },
    },
  },
}

const record = (over: object = {}) => ({
  hostlabel: 'app',
  fqdn: 'app.shop.com',
  recordType: 'DNS_RECORD_TYPE_CNAME',
  requiredValue: 'g05ns7.up.railway.app',
  currentValue: '',
  status: 'DNS_RECORD_STATUS_REQUIRES_UPDATE',
  zone: 'shop.com',
  purpose: 'DNS_RECORD_PURPOSE_TRAFFIC_ROUTE',
  ...over,
})
const customDomain = (over: { domain?: string; status?: object } = {}) => ({
  id: 'cd_1',
  domain: over.domain ?? 'app.shop.com',
  deletedAt: null,
  status: {
    verified: false,
    verificationDnsHost: '_railway-verify.app',
    verificationToken: 'railway-verify=abc123',
    certificateStatus: 'CERTIFICATE_STATUS_TYPE_VALIDATING_OWNERSHIP',
    certificateErrorMessage: null,
    dnsRecords: [record()],
    ...over.status,
  },
})
const domains = (...customDomains: object[]) => ({
  body: { data: { domains: { customDomains } } },
})

const make = (f: typeof fetch) => createRailway({ token: 't' }, { fetch: f, backoffMs: 0 })

describe('railway target', () => {
  it('rejects a project that is not <projectId>/<serviceId>', async () => {
    const t = make(fakeGraphql({}))
    await expect(t.inspect('just-a-name', 'app.shop.com', 'shop.com')).rejects.toMatchObject({
      code: 'VALIDATION',
      fix: expect.stringContaining('<projectId>/<serviceId>'),
    })
  })

  it('not attached: no records yet, a warning, production environment found', async () => {
    const f = fakeGraphql({ RailwayEnvironments: environments, RailwayDomains: domains() })
    const inspection = await make(f).inspect('prj_1/svc_1', 'app.shop.com', 'shop.com')
    expect(inspection).toEqual({
      attached: false,
      records: [],
      warnings: [expect.stringContaining('Railway')],
    })
    expect(f.calls.map((c) => c.op)).toEqual(['RailwayEnvironments', 'RailwayDomains'])
    expect(f.calls[1]?.variables).toEqual({
      projectId: 'prj_1',
      environmentId: 'env_prod',
      serviceId: 'svc_1',
    })
    expect(f.calls[0]?.headers.authorization).toBe('Bearer t')
  })

  it('attached subdomain: the CNAME and ownership TXT Railway reports', async () => {
    const f = fakeGraphql({ RailwayEnvironments: environments, RailwayDomains: domains(customDomain()) })
    expect(await make(f).inspect('prj_1/svc_1', 'app.shop.com', 'shop.com')).toEqual({
      attached: true,
      records: [
        { name: 'app.shop.com', type: 'CNAME', content: 'g05ns7.up.railway.app' },
        { name: '_railway-verify.app.shop.com', type: 'TXT', content: 'railway-verify=abc123' },
      ],
    })
  })

  it('attached apex: CNAME at the root (core turns it into ALIAS/flattening), bare token gets its prefix', async () => {
    const apex = customDomain({
      domain: 'shop.com',
      status: {
        verificationDnsHost: '_railway-verify.shop.com',
        verificationToken: 'xyz',
        dnsRecords: [record({ hostlabel: '', fqdn: 'shop.com', requiredValue: 'k9x2.up.railway.app.' })],
      },
    })
    const f = fakeGraphql({ RailwayEnvironments: environments, RailwayDomains: domains(apex) })
    const { records } = await make(f).inspect('prj_1/svc_1', 'shop.com', 'shop.com')
    expect(records).toEqual([
      { name: 'shop.com', type: 'CNAME', content: 'k9x2.up.railway.app' },
      { name: '_railway-verify.shop.com', type: 'TXT', content: 'railway-verify=xyz' },
    ])
  })

  it('environment by name or ID from the third segment', async () => {
    const f = fakeGraphql({ RailwayEnvironments: environments, RailwayDomains: domains() })
    await make(f).inspect('prj_1/svc_1/staging', 'app.shop.com', 'shop.com')
    await make(f).inspect('prj_1/svc_1/env_staging', 'app.shop.com', 'shop.com')
    expect(f.calls.filter((c) => c.op === 'RailwayDomains').map((c) => c.variables.environmentId)).toEqual([
      'env_staging',
      'env_staging',
    ])
    await expect(make(f).inspect('prj_1/svc_1/nope', 'app.shop.com', 'shop.com')).rejects.toMatchObject({
      code: 'VALIDATION',
      fix: expect.stringContaining('staging, production'),
    })
  })

  it('attach creates the custom domain on the service', async () => {
    const f = fakeGraphql({
      RailwayEnvironments: environments,
      RailwayCustomDomainCreate: { body: { data: { customDomainCreate: { id: 'cd_1' } } } },
    })
    await make(f).attach('prj_1/svc_1', 'app.shop.com')
    expect(f.calls[1]).toMatchObject({
      op: 'RailwayCustomDomainCreate',
      variables: {
        input: { domain: 'app.shop.com', projectId: 'prj_1', environmentId: 'env_prod', serviceId: 'svc_1' },
      },
    })
  })

  it('attach maps a taken domain to CONFLICT', async () => {
    const f = fakeGraphql({
      RailwayEnvironments: environments,
      RailwayCustomDomainCreate: { body: gqlError('Domain app.shop.com is already in use') },
    })
    await expect(make(f).attach('prj_1/svc_1', 'app.shop.com')).rejects.toMatchObject({
      code: 'CONFLICT',
      fix: expect.stringContaining('another Railway service'),
    })
  })

  it('detach deletes the custom domain by its ID', async () => {
    const f = fakeGraphql({
      RailwayEnvironments: environments,
      RailwayDomains: domains(customDomain({ domain: 'other.shop.com' }), { ...customDomain(), id: 'cd_9' }),
      RailwayCustomDomainDelete: { body: { data: { customDomainDelete: true } } },
    })
    await make(f).detach?.('prj_1/svc_1', 'app.shop.com')
    expect(f.calls.at(-1)).toMatchObject({ op: 'RailwayCustomDomainDelete', variables: { id: 'cd_9' } })
  })

  it('detach counts an already-removed domain as done', async () => {
    const gone = { ...customDomain(), deletedAt: '2026-01-01T00:00:00Z' }
    const f = fakeGraphql({ RailwayEnvironments: environments, RailwayDomains: domains(gone) })
    await expect(make(f).detach?.('prj_1/svc_1', 'app.shop.com')).resolves.toBeUndefined()
    expect(f.calls.map((c) => c.op)).not.toContain('RailwayCustomDomainDelete')

    const raced = fakeGraphql({
      RailwayEnvironments: environments,
      RailwayDomains: domains(customDomain()),
      RailwayCustomDomainDelete: { body: gqlError('Custom domain not found') },
    })
    await expect(make(raced).detach?.('prj_1/svc_1', 'app.shop.com')).resolves.toBeUndefined()
  })

  it('verify: pending until verified, records propagated and the certificate valid', async () => {
    let status: object = {}
    const f = fakeGraphql({
      RailwayEnvironments: environments,
      RailwayDomains: () => domains(customDomain({ status })),
    })
    const t = make(f)
    expect(await t.verify('prj_1/svc_1', 'app.shop.com')).toEqual({
      state: 'pending',
      message: expect.stringContaining('ownership'),
    })
    status = { verified: true, certificateStatus: 'CERTIFICATE_STATUS_TYPE_ISSUING' }
    expect((await t.verify('prj_1/svc_1', 'app.shop.com')).state).toBe('pending')
    status = { verified: true, certificateStatus: 'CERTIFICATE_STATUS_TYPE_VALID' }
    expect(await t.verify('prj_1/svc_1', 'app.shop.com')).toEqual({ state: 'live' })
    status = {
      verified: true,
      certificateStatus: 'CERTIFICATE_STATUS_TYPE_ISSUE_FAILED',
      certificateErrorMessage: 'CAA record forbids issuance',
    }
    expect(await t.verify('prj_1/svc_1', 'app.shop.com')).toEqual({
      state: 'error',
      message: 'CAA record forbids issuance',
    })
  })

  it('verify: error when the domain is not on the service', async () => {
    const f = fakeGraphql({ RailwayEnvironments: environments, RailwayDomains: domains() })
    expect((await make(f).verify('prj_1/svc_1', 'app.shop.com')).state).toBe('error')
  })

  it('maps GraphQL errors sent with HTTP 200', async () => {
    const reply = (body: unknown) =>
      make(fakeGraphql({ RailwayEnvironments: { body } })).inspect('prj_1/svc_1', 'a.shop.com', 'shop.com')
    await expect(reply(gqlError('Not Authorized'))).rejects.toMatchObject({
      code: 'AUTH_FAILED',
      fix: expect.stringContaining('workspace token'),
    })
    await expect(reply(gqlError('Project not found'))).rejects.toMatchObject({
      code: 'PROVIDER_ERROR',
      fix: expect.stringContaining('project ID'),
    })
    await expect(reply(gqlError('You have exceeded the rate limit'))).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    })
    await expect(reply({ data: { environments: { nope: 1 } } })).rejects.toMatchObject({
      code: 'PROVIDER_ERROR',
    })
  })

  it('maps GraphQL errors sent with HTTP 400 and 429', async () => {
    const f = fakeGraphql({
      RailwayEnvironments: {
        status: 400,
        body: gqlError('Variable "$projectId" got invalid value', 'BAD_USER_INPUT'),
      },
    })
    await expect(make(f).inspect('prj_1/svc_1', 'a.shop.com', 'shop.com')).rejects.toMatchObject({
      code: 'PROVIDER_ERROR',
      message: expect.stringContaining('invalid value'),
    })
    const limited = fakeGraphql({
      RailwayEnvironments: { status: 429, body: { message: 'Too many requests' } },
    })
    await expect(make(limited).inspect('prj_1/svc_1', 'a.shop.com', 'shop.com')).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    })
  })

  it('needs a token', () => {
    expect(() => createRailway({})).toThrow(expect.objectContaining({ code: 'NOT_CONFIGURED' }))
  })
})

describe('railway detect', () => {
  const home = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE }
  afterEach(() => Object.assign(process.env, home))

  async function withHome(projects: object) {
    const dir = await mkdtemp(join(tmpdir(), 'dk-railway-home-'))
    await mkdir(join(dir, '.railway'))
    await writeFile(join(dir, '.railway', 'config.json'), JSON.stringify({ projects, user: { token: 'x' } }))
    process.env.HOME = dir
    process.env.USERPROFILE = dir
  }

  it('uses the IDs from `railway link` with high confidence', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dk-railway-'))
    await withHome({
      [resolve(dir)]: { projectPath: resolve(dir), project: 'prj_1', environment: 'env_1', service: 'svc_1' },
    })
    expect(await railway.detect?.(dir)).toEqual({
      target: 'railway',
      project: 'prj_1/svc_1/env_1',
      confidence: 0.9,
      reason: 'railway link',
    })
  })

  it('railway.json or railway.toml alone: Railway, but the IDs must be asked for', async () => {
    await withHome({})
    for (const file of ['railway.json', 'railway.toml']) {
      const dir = await mkdtemp(join(tmpdir(), 'dk-railway-'))
      await writeFile(join(dir, file), '')
      expect(await railway.detect?.(dir)).toEqual({
        target: 'railway',
        project: '',
        confidence: 0.5,
        reason: file,
      })
    }
    expect(await railway.detect?.(await mkdtemp(join(tmpdir(), 'dk-empty-')))).toBeNull()
  })
})

const LIVE_TOKEN = process.env.NAMEWIRE_LIVE_RAILWAY_TOKEN
const LIVE_PROJECT = process.env.NAMEWIRE_LIVE_RAILWAY_PROJECT

describe.skipIf(!LIVE_TOKEN || !LIVE_PROJECT)('railway live contract', () => {
  it('reads a service’s domains and reports an unknown domain as not attached', async () => {
    const t = createRailway({ token: LIVE_TOKEN as string })
    const domain = `namewire-contract-${Date.now()}.example.com`
    expect(await t.inspect(LIVE_PROJECT as string, domain, 'example.com')).toMatchObject({
      attached: false,
      records: [],
    })
    expect((await t.verify(LIVE_PROJECT as string, domain)).state).toBe('error')
    await expect(t.detach?.(LIVE_PROJECT as string, domain)).resolves.toBeUndefined()
  })
})
