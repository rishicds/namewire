import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createFly, fly, flyStatus } from '../src/index.ts'

function fakeFetch(routes: Record<string, unknown>) {
  const calls: { key: string; body?: unknown; auth?: string }[] = []
  const fn = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${new URL(String(input)).pathname}`
    const auth = (init?.headers as Record<string, string> | undefined)?.authorization
    calls.push({ key, body: init?.body ? JSON.parse(String(init.body)) : undefined, auth })
    return key in routes ? Response.json(routes[key]) : Response.json({ error: 'Not Found' }, { status: 404 })
  }) as typeof fetch
  return Object.assign(fn, { calls })
}

const requirements = {
  a: ['66.241.124.10'],
  aaaa: ['2a09:8280:1::4e:1'],
  cname: 'my-app.fly.dev',
  acme_challenge: { name: '_acme-challenge.shop.com', target: 'shop.com.x.flydns.net' },
}

describe('fly detect', () => {
  it('reads the app name from fly.toml', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dk-fly-'))
    await writeFile(join(dir, 'fly.toml'), "# fly.toml\napp = 'my-app'\nprimary_region = 'ams'\n")
    expect(await fly.detect?.(dir)).toEqual({
      target: 'fly',
      project: 'my-app',
      confidence: 0.9,
      reason: 'fly.toml',
    })
    expect(await fly.detect?.(await mkdtemp(join(tmpdir(), 'dk-empty-')))).toBeNull()
  })
})

describe('fly target', () => {
  it('before attach: CNAME to <app>.fly.dev', async () => {
    const f = fakeFetch({})
    expect(
      await createFly({ token: 't' }, { fetch: f, backoffMs: 0 }).inspect(
        'my-app',
        'app.shop.com',
        'shop.com',
      ),
    ).toEqual({
      attached: false,
      records: [{ name: 'app.shop.com', type: 'CNAME', content: 'my-app.fly.dev' }],
    })
    expect(f.calls[0]?.auth).toBe('Bearer t')
  })

  it('after attach: apex uses the A/AAAA from dns_requirements', async () => {
    const f = fakeFetch({
      'GET /v1/apps/my-app/certificates/shop.com': {
        status: 'pending_validation',
        dns_requirements: requirements,
      },
    })
    expect(
      await createFly({ token: 'FlyV1 fm2_x' }, { fetch: f, backoffMs: 0 }).inspect(
        'my-app',
        'shop.com',
        'shop.com',
      ),
    ).toEqual({
      attached: true,
      records: [
        { name: 'shop.com', type: 'A', content: '66.241.124.10' },
        { name: 'shop.com', type: 'AAAA', content: '2a09:8280:1::4e:1' },
      ],
    })
    expect(f.calls[0]?.auth).toBe('FlyV1 fm2_x')
  })

  it('attach requests an ACME certificate for the hostname', async () => {
    const f = fakeFetch({ 'POST /v1/apps/my-app/certificates/acme': { status: 'pending_validation' } })
    await createFly({ token: 't' }, { fetch: f, backoffMs: 0 }).attach('my-app', 'app.shop.com')
    expect(f.calls[0]).toMatchObject({
      key: 'POST /v1/apps/my-app/certificates/acme',
      body: { hostname: 'app.shop.com' },
    })
  })

  it('detach deletes the hostname and its certificates', async () => {
    const f = fakeFetch({ 'DELETE /v1/apps/my-app/certificates/app.shop.com': null })
    await createFly({ token: 't' }, { fetch: f, backoffMs: 0 }).detach?.('my-app', 'app.shop.com')
    expect(f.calls.map((c) => c.key)).toEqual(['DELETE /v1/apps/my-app/certificates/app.shop.com'])
  })

  it('detach counts an already-removed hostname as done', async () => {
    const f = fakeFetch({})
    await expect(
      createFly({ token: 't' }, { fetch: f, backoffMs: 0 }).detach?.('my-app', 'app.shop.com'),
    ).resolves.toBeUndefined()
  })

  it('verify posts to /check and maps the status', async () => {
    const f = fakeFetch({
      'POST /v1/apps/my-app/certificates/app.shop.com/check': { status: 'active', configured: true },
    })
    expect(
      await createFly({ token: 't' }, { fetch: f, backoffMs: 0 }).verify('my-app', 'app.shop.com'),
    ).toEqual({ state: 'live' })
  })

  it.each([
    [{ status: 'active' }, 'live'],
    [{ status: 'pending_validation', validation_errors: [] }, 'pending'],
    [{ status: 'pending_ownership', validation_errors: [{ message: 'TXT missing' }] }, 'pending'],
    [{ status: 'failed', validation_errors: [{ message: 'CAA blocks letsencrypt.org' }] }, 'error'],
  ])('status %o → %s', (cert, state) => {
    expect(flyStatus(cert).state).toBe(state)
  })
})
