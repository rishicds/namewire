import { describe, expect, it } from 'vitest'
import { createKit, describePlan, NamewireError } from '../src/index.ts'
import { fakeDns, fakeTarget, memoryProvider, memoryStore } from '../src/testing.ts'

const vercelLike = (opts: Partial<Parameters<typeof fakeTarget>[0]> = {}) =>
  fakeTarget({
    id: 'vercel',
    name: 'Vercel',
    records: (d) => [{ name: d, type: 'CNAME', content: 'abc.vercel-dns-017.com' }],
    ...opts,
  })

function setup(zone: Parameters<typeof memoryProvider>[0], target = vercelLike()) {
  const provider = memoryProvider(zone, { id: 'cloudflare' })
  const store = memoryStore()
  const kit = createKit({
    providers: [provider],
    targets: { vercel: target },
    store,
    dns: fakeDns(provider),
    fetch: (async () => new Response(null, { status: 200 })) as unknown as typeof fetch,
    sleep: async () => {},
  })
  return { kit, provider, store, target }
}

describe('locating a domain across providers', () => {
  const request = {
    domain: 'app.example.com',
    records: [{ name: 'app.example.com', type: 'A' as const, content: '192.0.2.1' }],
  }

  const failed = (id: string, error: NamewireError) => {
    const provider = memoryProvider({}, { id })
    provider.listDomains = async () => {
      throw error
    }
    return provider
  }

  it('reports unchecked accounts when the checked accounts do not manage the domain', async () => {
    const expired = failed('cloudflare', new NamewireError('AUTH_FAILED', 'Key expired.'))
    const offline = failed('route53', new NamewireError('NETWORK', 'Request timed out.'))
    const empty = memoryProvider({}, { id: 'porkbun' })
    const kit = createKit({ providers: [expired, empty, offline], store: memoryStore() })

    await expect(kit.plan(request)).rejects.toMatchObject({
      code: 'ZONE_NOT_FOUND',
      message: expect.stringContaining('cloudflare: Key expired.; route53: Request timed out.'),
      fix: expect.stringContaining('namewire login'),
    })
  })

  it('still finds the domain when another provider cannot be checked', async () => {
    const expired = failed('cloudflare', new NamewireError('AUTH_FAILED', 'Key expired.'))
    const matching = memoryProvider({ 'example.com': [] }, { id: 'porkbun' })
    const kit = createKit({ providers: [expired, matching], store: memoryStore() })

    expect((await kit.plan(request)).provider).toBe('porkbun')
    expect(matching.calls).toEqual([])
  })

  it('keeps the original error when every provider fails', async () => {
    const expired = failed('cloudflare', new NamewireError('AUTH_FAILED', 'Key expired.'))
    const offline = failed('route53', new NamewireError('NETWORK', 'Request timed out.'))
    const kit = createKit({ providers: [expired, offline], store: memoryStore() })

    await expect(kit.plan(request)).rejects.toMatchObject({ code: 'AUTH_FAILED', message: 'Key expired.' })
  })

  it('keeps the original missing-domain error when all accounts were checked', async () => {
    const kit = createKit({ providers: [memoryProvider({})], store: memoryStore() })

    await expect(kit.plan(request)).rejects.toMatchObject({
      code: 'ZONE_NOT_FOUND',
      message: 'None of your connected accounts manage app.example.com.',
    })
  })
})

describe('connect: plan → apply → verify', () => {
  it('takes a new project live on a subdomain, touching nothing else', async () => {
    const { kit, provider, store, target } = setup({
      'rishipaul.com': [{ name: '@', type: 'MX', content: 'mx.mail.com' }],
    })
    const plan = await kit.plan({
      domain: 'myproject.rishipaul.com',
      target: { id: 'vercel', project: 'myproject' },
    })
    expect(plan.changes).toHaveLength(1)
    expect(plan.target?.attach).toBe(true)
    expect(provider.calls).toHaveLength(0) // planning never writes

    const outcome = await kit.apply(plan.id)
    expect(target.attachCalls).toEqual(['myproject.rishipaul.com'])
    expect(outcome.followUp).toBeUndefined()
    const lock = await store.getLock('myproject.rishipaul.com')
    expect(lock?.records.map((r) => r.content)).toEqual(['abc.vercel-dns-017.com'])
    expect(provider.zones.get('rishipaul.com')).toHaveLength(2)

    const result = await kit.verify('myproject.rishipaul.com')
    expect(result).toMatchObject({ live: true, dns: true, https: true })
  })

  it('adopts an already-correct domain: zero changes, lockfile written, nothing sent to DNS', async () => {
    const { kit, provider, store } = setup(
      { 'shop.com': [{ name: '@', type: 'CNAME', content: 'abc.vercel-dns-017.com' }] },
      vercelLike({ attached: true }),
    )
    const plan = await kit.plan({ domain: 'shop.com', target: { id: 'vercel', project: 'shop' } })
    expect(plan.changes).toEqual([])
    expect(plan.target?.attach).toBe(false)
    await kit.apply(plan.id)
    expect(provider.calls).toEqual([])
    expect((await store.getLock('shop.com'))?.records).toHaveLength(1)
  })

  it('refuses a stale plan when DNS changed after planning', async () => {
    const { kit, provider } = setup({ 'shop.com': [] })
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
    provider.zones.get('shop.com')?.push({ name: 'app.shop.com', type: 'A', content: '6.6.6.6', id: 'x' })
    await expect(kit.apply(plan.id)).rejects.toMatchObject({ code: 'STALE_PLAN' })
    expect(provider.calls).toEqual([])
  })

  it('stops when the domain belongs to another project', async () => {
    const { kit } = setup({ 'shop.com': [] }, vercelLike({ ownedBy: 'someone-else' }))
    await expect(
      kit.plan({ domain: 'shop.com', target: { id: 'vercel', project: 'mine' } }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('returns a follow-up plan when the platform asks for a verification record after attach', async () => {
    const { kit } = setup(
      { 'shop.com': [] },
      vercelLike({
        afterAttach: () => [
          { name: '_vercel.shop.com', type: 'TXT', content: 'vc-domain-verify=app.shop.com,123' },
        ],
      }),
    )
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
    const { followUp } = await kit.apply(plan.id)
    expect(followUp?.changes).toEqual([
      {
        action: 'create',
        record: { name: '_vercel.shop.com', type: 'TXT', content: 'vc-domain-verify=app.shop.com,123' },
      },
    ])
    expect(followUp?.target?.attach).toBe(false)
  })

  it('attaches first when the platform only names its records after attach (Railway)', async () => {
    const { kit, provider } = setup(
      { 'shop.com': [] },
      vercelLike({
        records: () => [],
        afterAttach: (d) => [{ name: d, type: 'CNAME', content: 'g05ns7.up.railway.app' }],
      }),
    )
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
    expect(plan.changes).toEqual([])
    expect(plan.target?.attach).toBe(true)
    const { followUp } = await kit.apply(plan.id)
    expect(provider.calls).toEqual([])
    expect(followUp?.changes).toEqual([
      { action: 'create', record: { name: 'app.shop.com', type: 'CNAME', content: 'g05ns7.up.railway.app' } },
    ])
  })

  it('still refuses a plan with nothing to point and nothing to attach', async () => {
    const { kit } = setup({ 'shop.com': [] }, vercelLike({ records: () => [], attached: true }))
    await expect(
      kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } }),
    ).rejects.toMatchObject({ code: 'VALIDATION' })
  })

  it('blocks before apply when CAA forbids the certificate issuer', async () => {
    const provider = memoryProvider({ 'shop.com': [] }, { id: 'cloudflare' })
    const kit = createKit({
      providers: [provider],
      targets: { vercel: vercelLike() },
      store: memoryStore(),
      dns: fakeDns(provider, { 'shop.com': [{ tag: 'issue', value: 'digicert.com' }] }),
    })
    const err = (await kit
      .plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
      .catch((e) => e)) as NamewireError
    expect(err.code).toBe('CAA_BLOCKED')
    expect(err.fix).toContain('CAA 0 issue "letsencrypt.org"')
  })
})

describe('disconnect, drift and rollback', () => {
  it('disconnect removes only managed records', async () => {
    const { kit, provider, store } = setup({
      'shop.com': [{ name: 'blog', type: 'CNAME', content: 'ghost.io' }],
    })
    await kit.apply((await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })).id)
    const plan = await kit.planDisconnect('app.shop.com')
    expect(plan.changes).toHaveLength(1)
    await kit.apply(plan.id)
    expect(provider.zones.get('shop.com')?.map((r) => r.name)).toEqual(['blog.shop.com'])
    expect(await store.getLock('app.shop.com')).toBeUndefined()
  })

  it('status reports a managed record edited by hand', async () => {
    const { kit, provider } = setup({ 'shop.com': [] })
    await kit.apply((await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })).id)
    const rec = provider.zones.get('shop.com')?.[0]
    if (rec) rec.content = 'hand-edited.example.com'
    const [s] = await kit.status('app.shop.com')
    expect(s?.drift).toHaveLength(1)
    expect(s?.drift[0]?.found?.content).toBe('hand-edited.example.com')
  })

  it('restores the snapshot taken before an apply', async () => {
    const { kit, provider } = setup({ 'shop.com': [{ name: 'app', type: 'A', content: '1.1.1.1' }] })
    await kit.apply((await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })).id)
    expect(provider.zones.get('shop.com')?.[0]?.type).toBe('CNAME')

    const restore = await kit.planRestore('app.shop.com')
    await kit.apply(restore.id)
    expect(provider.zones.get('shop.com')?.map((r) => `${r.type} ${r.content}`)).toEqual(['A 1.1.1.1'])
  })

  it('when every write fails part-way, undo still restores the snapshot', async () => {
    const { kit, provider } = setup({
      'shop.com': [
        { name: 'app', type: 'A', content: '1.1.1.1' },
        { name: '@', type: 'MX', content: 'mx.mail.com' },
      ],
    })
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
    const original = provider.applyChanges
    provider.applyChanges = async (zone, changes) => {
      await original(zone, changes.slice(0, 1)) // the delete lands…
      throw new Error('network dropped') // …then the create never happens
    }
    // The automatic put-back fails the same way, so the user is told to run undo.
    await expect(kit.apply(plan.id)).rejects.toMatchObject({ code: 'ROLLBACK_FAILED' })

    provider.applyChanges = original
    await kit.apply((await kit.planRestore('app.shop.com')).id)
    expect(
      provider.zones
        .get('shop.com')
        ?.map((r) => `${r.name} ${r.type} ${r.content}`)
        .sort(),
    ).toEqual(['app.shop.com A 1.1.1.1', 'shop.com MX mx.mail.com'])
  })
})

describe('target warnings', () => {
  it('a caveat from the target (the server static-IP warning) is carried in the plan', async () => {
    const { kit } = setup(
      { 'shop.com': [] },
      vercelLike({ warnings: ['Use a static IP, or the domain breaks when the server restarts.'] }),
    )
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
    expect(plan.warnings).toContain('Use a static IP, or the domain breaks when the server restarts.')
    expect(describePlan(plan).notes.join(' ')).not.toContain('replaces something')
  })
})

describe('detach: the old project lets go, only as an approved plan step', () => {
  const netlifyLike = (opts: Partial<Parameters<typeof fakeTarget>[0]> = {}) =>
    fakeTarget({
      id: 'netlify',
      name: 'Netlify',
      records: (d) => [{ name: d, type: 'CNAME', content: 'shop.netlify.app' }],
      ...opts,
    })

  function moveSetup(
    opts: { vercel?: ReturnType<typeof fakeTarget>; netlify?: ReturnType<typeof fakeTarget> } = {},
  ) {
    const provider = memoryProvider({ 'shop.com': [] }, { id: 'cloudflare' })
    const store = memoryStore()
    const vercel = opts.vercel ?? vercelLike()
    const netlify = opts.netlify ?? netlifyLike()
    const log: string[] = []
    let https = true
    const kit = createKit({
      providers: [provider],
      targets: { vercel, netlify },
      store,
      dns: fakeDns(provider),
      fetch: (async () => {
        log.push('verify https')
        return new Response(null, { status: https ? 200 : 503 })
      }) as unknown as typeof fetch,
      sleep: async () => {},
    })
    for (const t of [vercel, netlify]) {
      const { attach, detach } = t
      t.attach = async (p, d) => {
        log.push(`attach ${t.id}`)
        await attach(p, d)
      }
      if (detach)
        t.detach = async (p, d) => {
          log.push(`detach ${t.id}`)
          await detach(p, d)
        }
    }
    const apply = provider.applyChanges
    provider.applyChanges = async (z, c) => {
      log.push('dns')
      await apply(z, c)
    }
    const connected = async () => {
      await kit.apply((await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })).id)
      log.length = 0
    }
    return { kit, provider, store, vercel, netlify, log, connected, setHttps: (v: boolean) => (https = v) }
  }

  it('disconnect plans a detach step; planning calls nothing', async () => {
    const { kit, vercel, connected } = moveSetup()
    await connected()
    const plan = await kit.planDisconnect('app.shop.com')
    expect(plan.detach).toEqual({ id: 'vercel', name: 'Vercel', project: 'p' })
    expect(describePlan(plan).notes.join(' ')).toContain('Detaches app.shop.com from p on Vercel')
    expect(vercel.detachCalls).toEqual([])
  })

  it('applying a disconnect removes the records, then detaches', async () => {
    const { kit, vercel, log, connected } = moveSetup()
    await connected()
    const outcome = await kit.apply((await kit.planDisconnect('app.shop.com')).id)
    expect(vercel.detachCalls).toEqual(['app.shop.com'])
    expect(log).toEqual(['dns', 'detach vercel'])
    expect(outcome.detachError).toBeUndefined()
  })

  it('a target without detach has no detach step', async () => {
    const { kit, connected } = moveSetup({ vercel: vercelLike({ detach: false }) })
    await connected()
    const plan = await kit.planDisconnect('app.shop.com')
    expect(plan.detach).toBeUndefined()
    expect((await kit.apply(plan.id)).detachError).toBeUndefined()
  })

  it('a refused detach keeps the DNS change and says what to do', async () => {
    const { kit, provider, store, connected } = moveSetup({
      vercel: vercelLike({ detachError: new NamewireError('AUTH_FAILED', 'Vercel said: forbidden') }),
    })
    await connected()
    const outcome = await kit.apply((await kit.planDisconnect('app.shop.com')).id)
    expect(provider.zones.get('shop.com')).toEqual([]) // DNS change stands, no rollback
    expect(await store.getLock('app.shop.com')).toBeUndefined()
    expect(outcome.detachError).toMatchObject({
      code: 'DETACH_FAILED',
      message: expect.stringContaining('still attached to p on Vercel'),
      fix: expect.stringContaining('Remove app.shop.com from p in your Vercel dashboard'),
    })
  })

  it('move attaches the new target, switches DNS, verifies, and only then detaches the old one', async () => {
    const { kit, vercel, netlify, store, log, connected } = moveSetup()
    await connected()
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'netlify', project: 'n' } })
    expect(plan.detach).toEqual({ id: 'vercel', name: 'Vercel', project: 'p' })
    expect(vercel.detachCalls).toEqual([])

    const outcome = await kit.apply(plan.id)
    expect(log[0]).toBe('attach netlify')
    expect(log[1]).toBe('dns')
    expect(log.indexOf('verify https')).toBeGreaterThan(1)
    expect(log.at(-1)).toBe('detach vercel')
    expect(netlify.attachCalls).toEqual(['app.shop.com'])
    expect(outcome.detachError).toBeUndefined()
    expect((await store.getLock('app.shop.com'))?.target).toEqual({ id: 'netlify', project: 'n' })
  })

  it('move keeps the old project attached while the new site is not live', async () => {
    const { kit, vercel, connected, setHttps } = moveSetup()
    await connected()
    setHttps(false)
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'netlify', project: 'n' } })
    const outcome = await kit.apply(plan.id, { timeoutMs: 1 })
    expect(vercel.detachCalls).toEqual([])
    expect(outcome.detachError).toMatchObject({
      code: 'DETACH_FAILED',
      fix: expect.stringContaining('namewire status'),
    })
  })

  it('move waits for the follow-up ownership record before detaching', async () => {
    const { kit, vercel, connected } = moveSetup({
      netlify: netlifyLike({
        afterAttach: () => [{ name: '_netlify.shop.com', type: 'TXT', content: 'challenge' }],
      }),
    })
    await connected()
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'netlify', project: 'n' } })
    const { followUp } = await kit.apply(plan.id)
    expect(vercel.detachCalls).toEqual([])
    expect(followUp?.detach).toEqual({ id: 'vercel', name: 'Vercel', project: 'p' })
    await kit.apply(followUp?.id as string)
    expect(vercel.detachCalls).toEqual(['app.shop.com'])
  })

  it('re-connecting the same project plans no detach', async () => {
    const { kit, connected } = moveSetup()
    await connected()
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
    expect(plan.detach).toBeUndefined()
  })
})

describe('apply that fails part-way', () => {
  // Like GoDaddy's adapter: deletes first, then the create is refused.
  function halfFailing(zone: Parameters<typeof memoryProvider>[0], failRollback = false) {
    const s = setup(zone)
    const real = s.provider.applyChanges.bind(s.provider)
    let calls = 0
    s.provider.applyChanges = async (z, changes) => {
      calls++
      if (calls === 1 || failRollback) {
        await real(
          z,
          changes.filter((c) => c.action === 'delete'),
        )
        throw new NamewireError('PROVIDER_ERROR', 'create refused')
      }
      return real(z, changes)
    }
    return s
  }
  const takeover = {
    'shop.com': [
      { name: 'app', type: 'A' as const, content: '203.0.113.9' },
      { name: '@', type: 'MX' as const, content: 'mx.mail.com' },
    ],
  }

  it('puts the records back, so the domain never resolves to nothing', async () => {
    const { kit, provider, store } = halfFailing(takeover)
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
    expect(plan.changes.some((c) => c.action === 'delete')).toBe(true)

    const err = await kit.apply(plan.id).catch((e) => e)
    expect(err).toBeInstanceOf(NamewireError)
    expect(err.code).toBe('PROVIDER_ERROR')
    expect(err.message).toMatch(/back the way it was/)
    expect(
      provider.zones
        .get('shop.com')
        ?.map((r) => `${r.type} ${r.content}`)
        .sort(),
    ).toEqual(['A 203.0.113.9', 'MX mx.mail.com'])
    expect(await store.getLock('app.shop.com')).toBeUndefined()
  })

  it('says how to undo by hand when putting it back fails too', async () => {
    const { kit } = halfFailing(takeover, true)
    const plan = await kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'p' } })
    const err = await kit.apply(plan.id).catch((e) => e)
    expect(err.code).toBe('ROLLBACK_FAILED')
    expect(err.fix).toMatch(/namewire undo app\.shop\.com/)
  })
})

