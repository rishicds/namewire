import { createKit } from '@domainkit/core'
import { fakeTarget, memoryProvider, memoryStore } from '@domainkit/core/testing'
import { Client, InMemoryTransport } from '@modelcontextprotocol/client'
import { describe, expect, it } from 'vitest'
import { createServer } from '../src/index.ts'

async function connect() {
  const provider = memoryProvider({ 'shop.com': [] }, { id: 'cloudflare' })
  const target = fakeTarget({
    id: 'vercel',
    name: 'Vercel',
    records: (d) => [{ name: d, type: 'CNAME', content: 'abc.vercel-dns.com' }],
  })
  const kit = createKit({
    providers: [provider],
    targets: { vercel: target },
    store: memoryStore(),
    fetch: (async () => new Response(null, { status: 200 })) as unknown as typeof fetch,
    sleep: async () => {},
  })
  const server = createServer({ kit, targetPlugins: [], cwd: '.', version: '0.0.0' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '0.0.0' })
  await Promise.all([server.connect(a), client.connect(b)])
  return { client, provider }
}

const text = (r: unknown) => (r as { content: { text: string }[] }).content[0]?.text ?? ''

describe('mcp server', () => {
  it('exposes only the safe tool set, with apply marked destructive', async () => {
    const { client } = await connect()
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual([
      'apply_plan',
      'check_availability',
      'detect_project',
      'plan_connect',
      'status',
    ])
    expect(tools.find((t) => t.name === 'apply_plan')?.annotations?.destructiveHint).toBe(true)
    expect(tools.find((t) => t.name === 'plan_connect')?.annotations?.readOnlyHint).toBe(true)
  })

  it('plans without writing, then applies by plan ID', async () => {
    const { client, provider } = await connect()
    const planned = await client.callTool({
      name: 'plan_connect',
      arguments: { domain: 'app.shop.com', target: 'vercel', project: 'p' },
    })
    expect(text(planned)).toContain('+ CNAME app.shop.com → abc.vercel-dns.com')
    expect(text(planned)).toContain('get an explicit yes')
    expect(provider.calls).toHaveLength(0)

    const planId = /plan (plan_[a-z0-9]+)/.exec(text(planned))?.[1]
    const applied = await client.callTool({ name: 'apply_plan', arguments: { planId } })
    expect(applied.isError).toBeFalsy()
    expect(provider.calls).toHaveLength(1)
  })

  it('adds the GitHub star line once per session, on the first successful result', async () => {
    const { client } = await connect()
    const footer = (r: unknown) =>
      (r as { content: { text: string }[] }).content
        .slice(1)
        .map((c) => c.text)
        .join('')
    const first = await client.callTool({ name: 'status', arguments: {} })
    const second = await client.callTool({ name: 'status', arguments: {} })
    expect(footer(first)).toContain('github.com/rishicds/domainkit')
    expect(footer(second)).toBe('')
  })

  it('returns domainkit error codes with a fix instead of protocol errors', async () => {
    const { client } = await connect()
    const r = await client.callTool({
      name: 'plan_connect',
      arguments: { domain: 'nope.org', target: 'vercel', project: 'p' },
    })
    expect(r.isError).toBe(true)
    expect(text(r)).toMatch(/^ZONE_NOT_FOUND: .*\nFix: /)
  })
})
