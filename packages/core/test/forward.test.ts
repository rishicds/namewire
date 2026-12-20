import { describe, expect, it } from 'vitest'
import { createKit, describePlan, NamewireError } from '../src/index.ts'
import { fakeDns, fakeTarget, memoryProvider, memoryStore } from '../src/testing.ts'

// GoDaddy-like: no CNAME flattening, no ALIAS, but it can forward the root domain.
function setup(opts: { forwarding?: boolean; railway?: boolean; forwards?: Record<string, string> } = {}) {
  const provider = memoryProvider(
    { 'shop.com': [{ name: '@', type: 'A', content: '34.102.136.180' }] },
    {
      id: 'godaddy',
      capabilities: { apexFlattening: false, alias: false },
      forwarding: opts.forwarding ?? true,
      forwards: opts.forwards,
    },
  )
  const target = fakeTarget({
    id: 'railway',
    name: 'Railway',
    // Railway names its CNAME only once the domain is added.
    records: (d) => (opts.railway ? [] : [{ name: d, type: 'CNAME', content: 'g05ns7.up.railway.app' }]),
    afterAttach: (d) => (opts.railway ? [{ name: d, type: 'CNAME', content: 'g05ns7.up.railway.app' }] : []),
  })
  const store = memoryStore()
  const kit = createKit({
    providers: [provider],
    targets: { railway: target },
    store,
    dns: fakeDns(provider),
    fetch: (async () => new Response(null, { status: 200 })) as unknown as typeof fetch,
    sleep: async () => {},
  })
  return { kit, provider, store, target }
}

const connectRoot = { domain: 'shop.com', target: { id: 'railway', project: 'shop' } }

describe('a root domain whose DNS host can only forward', () => {
  it('connects www and forwards the root to it', async () => {
    const { kit, provider, store, target } = setup()
    const plan = await kit.plan(connectRoot)

    expect(plan.domain).toBe('www.shop.com')
    expect(plan.forward).toEqual({ from: 'shop.com', to: 'https://www.shop.com/' })
    expect(plan.changes).toEqual([
      { action: 'create', record: { name: 'www.shop.com', type: 'CNAME', content: 'g05ns7.up.railway.app' } },
    ])
    expect(describePlan(plan).notes).toContain('Forwards shop.com to www.shop.com.')
    expect(plan.warnings.join(' ')).toMatch(/can’t point the root of shop\.com at Railway/)

    await kit.apply(plan.id)
    expect(target.attachCalls).toEqual(['www.shop.com'])
    expect(provider.forwards.get('shop.com')).toBe('https://www.shop.com/')
    // The root's own A record is GoDaddy's to manage while forwarding is on.
    expect(provider.zones.get('shop.com')?.some((r) => r.name === 'shop.com' && r.type === 'A')).toBe(true)
    expect((await store.getLock('www.shop.com'))?.forward).toBe('shop.com')
  })

  it('still refuses when the host cannot forward either', async () => {
    const { kit } = setup({ forwarding: false })
    await expect(kit.plan(connectRoot)).rejects.toThrow(/can't use a CNAME here/)
  })

  it('forwards only once the follow-up plan has written the www records', async () => {
    const { kit, provider } = setup({ railway: true })
    const first = await kit.plan(connectRoot)
    expect(first.domain).toBe('www.shop.com')
    const { followUp } = await kit.apply(first.id)
    expect(provider.forwards.has('shop.com')).toBe(false)
    expect(followUp?.forward).toEqual({ from: 'shop.com', to: 'https://www.shop.com/' })
    await kit.apply(followUp?.id ?? '')
    expect(provider.forwards.get('shop.com')).toBe('https://www.shop.com/')
  })

  it('says so when it replaces a forward set up elsewhere', async () => {
    const { kit } = setup({ forwards: { 'shop.com': 'https://old.example.com/' } })
    const plan = await kit.plan(connectRoot)
    expect(plan.warnings.join(' ')).toMatch(/shop\.com forwards to https:\/\/old\.example\.com\/ now/)
  })

  it('puts the www records back if the forward fails', async () => {
    const { kit, provider } = setup()
    provider.setForward = async () => {
      throw new NamewireError('NETWORK', 'GoDaddy timed out.')
    }
    const plan = await kit.plan(connectRoot)
    await expect(kit.apply(plan.id)).rejects.toThrow(/Nothing was left half-done/)
    expect(provider.zones.get('shop.com')?.some((r) => r.name === 'www.shop.com')).toBe(false)
  })

  it('disconnect removes the forward, and undo brings back the one before', async () => {
    const { kit, provider } = setup({ forwards: { 'shop.com': 'https://old.example.com/' } })
    await kit.apply((await kit.plan(connectRoot)).id)

    const undo = await kit.planRestore('www.shop.com')
    expect(undo.forward).toEqual({ from: 'shop.com', to: 'https://old.example.com/' })
    await kit.apply(undo.id)
    expect(provider.forwards.get('shop.com')).toBe('https://old.example.com/')

    await kit.apply((await kit.plan(connectRoot)).id)
    const off = await kit.planDisconnect('www.shop.com')
    expect(off.forward).toEqual({ from: 'shop.com', to: null })
    await kit.apply(off.id)
    expect(provider.forwards.has('shop.com')).toBe(false)
  })

  it('brings the forward back if a disconnect fails part-way', async () => {
    const { kit, provider } = setup()
    await kit.apply((await kit.plan(connectRoot)).id)
    const off = await kit.planDisconnect('www.shop.com')
    const write = provider.applyChanges
    provider.applyChanges = async () => {
      provider.applyChanges = write
      throw new NamewireError('NETWORK', 'GoDaddy timed out.')
    }
    await expect(kit.apply(off.id)).rejects.toThrow(/Nothing was left half-done/)
    expect(provider.forwards.get('shop.com')).toBe('https://www.shop.com/')
  })
})
