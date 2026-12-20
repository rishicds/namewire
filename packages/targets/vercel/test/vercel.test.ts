import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createVercel, vercel } from '../src/index.ts'

type Route = { status?: number; body: unknown }

/** A fetch that answers `METHOD /path` from a table and records every call. */
function fakeFetch(routes: Record<string, Route | (() => Route)>) {
  const calls: string[] = []
  const fn = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const url = new URL(String(input))
    const key = `${init?.method ?? 'GET'} ${url.pathname}`
    calls.push(`${key}${url.search}`)
    const r = routes[key]
    const { status = 200, body } =
      typeof r === 'function' ? r() : (r ?? { status: 404, body: { error: { code: 'not_found' } } })
    return new Response(JSON.stringify(body), { status })
  }) as typeof fetch
  return Object.assign(fn, { calls })
}

const config = {
  misconfigured: true,
  configuredBy: null,
  acceptedChallenges: [],
  recommendedCNAME: [
    { rank: 2, value: 'cname.vercel-dns.com.' },
    { rank: 1, value: 'd1d4fc829fe7bc7c.vercel-dns-017.com.' },
  ],
  recommendedIPv4: [{ rank: 1, value: ['216.198.79.1', '64.29.17.1'] }],
}
const pd = (over: object = {}) => ({
  name: 'app.shop.com',
  apexName: 'shop.com',
  projectId: 'prj_1',
  verified: true,
  ...over,
})

describe('vercel detect', () => {
  it('reads .vercel/project.json with high confidence', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dk-vercel-'))
    await mkdir(join(dir, '.vercel'))
    await writeFile(
      join(dir, '.vercel', 'project.json'),
      JSON.stringify({ projectId: 'prj_1', orgId: 'team_1' }),
    )
    expect(await vercel.detect?.(dir)).toMatchObject({ project: 'prj_1', confidence: 0.95 })
  })

  it('falls back to vercel.json and the folder name', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dk-vercel-'))
    await writeFile(join(dir, 'vercel.json'), '{}')
    expect(await vercel.detect?.(dir)).toMatchObject({
      confidence: 0.6,
      project: expect.stringMatching(/^dk-vercel-/),
    })
    expect(await vercel.detect?.(await mkdtemp(join(tmpdir(), 'dk-empty-')))).toBeNull()
  })
})

describe('vercel target', () => {
  it('before attach: CNAME from rank 1, no TXT, team query appended', async () => {
    const f = fakeFetch({ 'GET /v6/domains/app.shop.com/config': { body: config } })
    const t = createVercel({ token: 't', teamId: 'team_1' }, { fetch: f, backoffMs: 0 })
    expect(await t.inspect('prj_1', 'app.shop.com', 'shop.com')).toEqual({
      attached: false,
      records: [{ name: 'app.shop.com', type: 'CNAME', content: 'd1d4fc829fe7bc7c.vercel-dns-017.com.' }],
      ownedBy: undefined,
    })
    expect(f.calls.every((c) => c.includes('teamId=team_1'))).toBe(true)
    expect(f.calls.some((c) => c.includes('projectIdOrName=prj_1'))).toBe(true)
  })

  it('apex uses the recommended IPv4', async () => {
    const f = fakeFetch({ 'GET /v6/domains/shop.com/config': { body: config } })
    const { records } = await createVercel({ token: 't' }, { fetch: f, backoffMs: 0 }).inspect(
      'prj_1',
      'shop.com',
      'shop.com',
    )
    expect(records).toEqual([{ name: 'shop.com', type: 'A', content: '216.198.79.1' }])
  })

  it('after attach: adds the verification TXT while unverified', async () => {
    const verification = [
      {
        type: 'TXT',
        domain: '_vercel.shop.com',
        value: 'vc-domain-verify=app.shop.com,abc',
        reason: 'pending',
      },
    ]
    const f = fakeFetch({
      'GET /v6/domains/app.shop.com/config': { body: config },
      'GET /v9/projects/prj_1/domains/app.shop.com': { body: pd({ verified: false, verification }) },
    })
    const inspection = await createVercel({ token: 't' }, { fetch: f, backoffMs: 0 }).inspect(
      'prj_1',
      'app.shop.com',
      'shop.com',
    )
    expect(inspection.attached).toBe(true)
    expect(inspection.records).toContainEqual({
      name: '_vercel.shop.com',
      type: 'TXT',
      content: 'vc-domain-verify=app.shop.com,abc',
    })
  })

  it('reports the project that already owns the domain', async () => {
    const f = fakeFetch({
      'GET /v6/domains/app.shop.com/config': { body: config },
      'GET /v1/domains/shop.com/project-domains': {
        body: { pagination: {}, projectDomains: [pd({ projectId: 'prj_other' })] },
      },
      'GET /v9/projects/prj_other': { body: { id: 'prj_other', name: 'marketing-site' } },
    })
    const inspection = await createVercel({ token: 't' }, { fetch: f, backoffMs: 0 }).inspect(
      'prj_1',
      'app.shop.com',
      'shop.com',
    )
    expect(inspection).toMatchObject({ attached: false, ownedBy: 'marketing-site' })
  })

  it('maps the 409 on attach to CONFLICT', async () => {
    const f = fakeFetch({
      'POST /v10/projects/prj_1/domains': {
        status: 409,
        body: {
          error: {
            code: 'domain_already_in_use',
            message: 'Cannot add app.shop.com since it is already in use',
          },
        },
      },
    })
    await expect(
      createVercel({ token: 't' }, { fetch: f, backoffMs: 0 }).attach('prj_1', 'app.shop.com'),
    ).rejects.toMatchObject({
      code: 'CONFLICT',
    })
  })

  it('detach removes the domain from the project (DELETE, team query kept)', async () => {
    const f = fakeFetch({ 'DELETE /v9/projects/prj_1/domains/app.shop.com': { body: {} } })
    await createVercel({ token: 't', teamId: 'team_1' }, { fetch: f, backoffMs: 0 }).detach?.(
      'prj_1',
      'app.shop.com',
    )
    expect(f.calls).toEqual(['DELETE /v9/projects/prj_1/domains/app.shop.com?teamId=team_1'])
  })

  it('detach counts an already-removed domain as done', async () => {
    const f = fakeFetch({})
    await expect(
      createVercel({ token: 't' }, { fetch: f, backoffMs: 0 }).detach?.('prj_1', 'app.shop.com'),
    ).resolves.toBeUndefined()
  })

  it('detach maps the 409 (project being transferred) to CONFLICT with a fix', async () => {
    const f = fakeFetch({
      'DELETE /v9/projects/prj_1/domains/app.shop.com': {
        status: 409,
        body: { error: { message: 'The project is currently being transferred' } },
      },
    })
    await expect(
      createVercel({ token: 't' }, { fetch: f, backoffMs: 0 }).detach?.('prj_1', 'app.shop.com'),
    ).rejects.toMatchObject({ code: 'CONFLICT', fix: expect.stringContaining('transfer') })
  })

  it('verify: live only when verified and configured', async () => {
    let misconfigured = true
    const f = fakeFetch({
      'GET /v9/projects/prj_1/domains/app.shop.com': { body: pd() },
      'GET /v6/domains/app.shop.com/config': () => ({ body: { ...config, misconfigured } }),
    })
    const t = createVercel({ token: 't' }, { fetch: f, backoffMs: 0 })
    expect((await t.verify('prj_1', 'app.shop.com')).state).toBe('pending')
    misconfigured = false
    expect(await t.verify('prj_1', 'app.shop.com')).toEqual({ state: 'live' })
  })
})
