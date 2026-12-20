import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createNetlify, NETLIFY_APEX_IP, netlify } from '../src/index.ts'

/** A fake Netlify holding one site in memory; PATCH merges like the real API. */
function fakeNetlify(site: Record<string, unknown>, cert?: unknown) {
  const patches: unknown[] = []
  const fn = (async (input: URL | RequestInfo, init?: RequestInit) => {
    const { pathname } = new URL(String(input))
    if (pathname === '/api/v1/sites/s1' && init?.method === 'PATCH') {
      const body = JSON.parse(String(init.body))
      patches.push(body)
      Object.assign(site, body)
    }
    if (pathname === '/api/v1/sites/s1') return Response.json(site)
    if (pathname === '/api/v1/sites/s1/ssl' && cert) return Response.json(cert)
    return Response.json({ message: 'Not Found' }, { status: 404 })
  }) as typeof fetch
  return { fetch: fn, patches, site }
}

const base = {
  name: 'brave-curie-12345',
  default_domain: 'brave-curie-12345.netlify.app',
  custom_domain: null,
  domain_aliases: [],
}

describe('netlify detect', () => {
  it('prefers .netlify/state.json, then netlify.toml', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dk-netlify-'))
    await writeFile(join(dir, 'netlify.toml'), '[build]\npublish = "dist"\n')
    expect(await netlify.detect?.(dir)).toMatchObject({ confidence: 0.6 })
    await mkdir(join(dir, '.netlify'))
    await writeFile(join(dir, '.netlify', 'state.json'), JSON.stringify({ siteId: 's1' }))
    expect(await netlify.detect?.(dir)).toMatchObject({ project: 's1', confidence: 0.95 })
  })
})

describe('netlify target', () => {
  it('inspect: CNAME to the netlify.app host for a subdomain, A for the apex', async () => {
    const { fetch } = fakeNetlify({ ...base })
    const t = createNetlify({ token: 't' }, { fetch, backoffMs: 0 })
    expect(await t.inspect('s1', 'www.shop.com', 'shop.com')).toEqual({
      attached: false,
      records: [{ name: 'www.shop.com', type: 'CNAME', content: 'brave-curie-12345.netlify.app' }],
    })
    expect((await t.inspect('s1', 'shop.co.uk', 'shop.co.uk')).records).toEqual([
      { name: 'shop.co.uk', type: 'A', content: NETLIFY_APEX_IP },
    ])
  })

  it('attach sets custom_domain when the site has none', async () => {
    const n = fakeNetlify({ ...base })
    const t = createNetlify({ token: 't' }, { fetch: n.fetch, backoffMs: 0 })
    await t.attach('s1', 'www.shop.com')
    expect(n.patches).toEqual([{ custom_domain: 'www.shop.com' }])
    expect((await t.inspect('s1', 'www.shop.com', 'shop.com')).attached).toBe(true)
  })

  it('attach keeps existing aliases when adding one (the field replaces the list)', async () => {
    const n = fakeNetlify({ ...base, custom_domain: 'shop.com', domain_aliases: ['old.shop.com'] })
    const t = createNetlify({ token: 't' }, { fetch: n.fetch, backoffMs: 0 })
    await t.attach('s1', 'app.shop.com')
    expect(n.patches).toEqual([{ domain_aliases: ['old.shop.com', 'app.shop.com'] }])
    await t.attach('s1', 'app.shop.com')
    expect(n.patches).toHaveLength(1)
  })

  it('detach drops just that alias and keeps the rest (the field replaces the list)', async () => {
    const n = fakeNetlify({
      ...base,
      custom_domain: 'shop.com',
      domain_aliases: ['a.shop.com', 'b.shop.com'],
    })
    const t = createNetlify({ token: 't' }, { fetch: n.fetch, backoffMs: 0 })
    await t.detach?.('s1', 'a.shop.com')
    expect(n.patches).toEqual([{ domain_aliases: ['b.shop.com'] }])
    expect(n.site.custom_domain).toBe('shop.com')
  })

  it('detach clears the primary custom domain', async () => {
    const n = fakeNetlify({ ...base, custom_domain: 'www.shop.com' })
    const t = createNetlify({ token: 't' }, { fetch: n.fetch, backoffMs: 0 })
    await t.detach?.('s1', 'www.shop.com')
    expect(n.patches).toEqual([{ custom_domain: null }])
    expect((await t.inspect('s1', 'www.shop.com', 'shop.com')).attached).toBe(false)
  })

  it('detach does nothing when the domain is already gone', async () => {
    const n = fakeNetlify({ ...base })
    await createNetlify({ token: 't' }, { fetch: n.fetch, backoffMs: 0 }).detach?.('s1', 'www.shop.com')
    expect(n.patches).toEqual([])
  })

  it('verify: live once the certificate covers the domain', async () => {
    const attached = { ...base, custom_domain: 'www.shop.com' }
    const pending = fakeNetlify({ ...attached })
    expect(
      (
        await createNetlify({ token: 't' }, { fetch: pending.fetch, backoffMs: 0 }).verify(
          's1',
          'www.shop.com',
        )
      ).state,
    ).toBe('pending')
    const issued = fakeNetlify({ ...attached }, { state: 'issued', domains: ['www.shop.com', 'shop.com'] })
    expect(
      await createNetlify({ token: 't' }, { fetch: issued.fetch, backoffMs: 0 }).verify('s1', 'www.shop.com'),
    ).toEqual({
      state: 'live',
    })
  })
})
