import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createServer, httpsSnippet, STATIC_IP_WARNING, server, serverRecord } from '../src/index.ts'

describe('server detect', () => {
  it('a bare Dockerfile is a low-confidence guess; platform files win', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dk-server-'))
    expect(await server.detect?.(dir)).toBeNull()
    await writeFile(join(dir, 'Dockerfile'), 'FROM node:26\n')
    expect(await server.detect?.(dir)).toMatchObject({ project: '', confidence: 0.3 })
    await writeFile(join(dir, 'fly.toml'), 'app = "x"\n')
    expect(await server.detect?.(dir)).toBeNull()
  })

  it.each(['render.yaml', 'railway.json', 'railway.toml'])('steps aside for %s', async (file) => {
    const dir = await mkdtemp(join(tmpdir(), 'dk-server-'))
    await writeFile(join(dir, 'Dockerfile'), 'FROM node:26\n')
    await writeFile(join(dir, file), '')
    expect(await server.detect?.(dir)).toBeNull()
  })
})

describe('server target', () => {
  it('points A at IPv4 and AAAA at canonical IPv6', async () => {
    expect(await createServer().inspect('203.0.113.10', 'shop.com', 'shop.com')).toMatchObject({
      attached: true,
      records: [{ name: 'shop.com', type: 'A', content: '203.0.113.10' }],
    })
    expect(serverRecord('2001:0DB8:0000::0001', 'shop.com')).toEqual({
      name: 'shop.com',
      type: 'AAAA',
      content: '2001:db8::1',
    })
  })

  it.each([
    '10.0.0.5',
    '172.16.4.1',
    '172.31.255.255',
    '192.168.1.1',
    '127.0.0.1',
    '169.254.1.1',
    '100.64.0.1',
    '::1',
    'fe80::1',
    'fd00::1',
  ])('rejects private/reserved %s', (ip) => {
    expect(() => serverRecord(ip, 'shop.com')).toThrow(expect.objectContaining({ code: 'VALIDATION' }))
  })

  it.each(['', 'not-an-ip', '256.1.1.1', '1.2.3', '1:2:3'])('rejects malformed %j', (ip) => {
    expect(() => serverRecord(ip, 'shop.com')).toThrow(expect.objectContaining({ code: 'VALIDATION' }))
  })

  it('accepts public addresses at the edges of private ranges', () => {
    expect(serverRecord('172.32.0.1', 'a.shop.com').type).toBe('A')
    expect(serverRecord('11.0.0.1', 'a.shop.com').type).toBe('A')
  })

  it('every plan carries the static-IP warning, since login never runs for a server', async () => {
    const { warnings } = await createServer().inspect('203.0.113.10', 'shop.com', 'shop.com')
    expect(warnings).toEqual([STATIC_IP_WARNING])
    expect(STATIC_IP_WARNING).toMatch(/static/)
  })

  it('has nothing to detach', () => {
    expect(createServer().detach).toBeUndefined()
  })

  it('attach is a no-op and verify defers to core', async () => {
    const t = createServer()
    await expect(t.attach('203.0.113.10', 'shop.com')).resolves.toBeUndefined()
    expect(await t.verify('203.0.113.10', 'shop.com')).toEqual({ state: 'live' })
  })

  it('prints Caddy and certbot snippets for the domain', () => {
    const { caddy, certbot } = httpsSnippet('shop.com')
    expect(caddy.split('\n')).toHaveLength(3)
    expect(caddy).toContain('shop.com {')
    expect(certbot).toContain('-d shop.com')
  })
})
