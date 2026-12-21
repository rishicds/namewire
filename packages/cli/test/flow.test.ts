import { createKit, type NamewireError } from '@rishicds/namewire-core'
import { fakeDns, fakeTarget, memoryProvider, memoryStore } from '@rishicds/namewire-core/testing'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { confirmAndApply } from '../src/flow.ts'
import type { Runtime } from '../src/runtime.ts'
import type { Io } from '../src/ui.ts'

const confirm = vi.hoisted(() => vi.fn())
vi.mock('@clack/prompts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clack/prompts')>()),
  confirm,
}))

// JSON mode keeps the flow silent; `yes`/`interactive` are what the tests vary.
const io = (over: Partial<Io> = {}): Io => ({ json: true, yes: false, interactive: false, ...over })

function setup(
  opts: { zone?: Parameters<typeof memoryProvider>[0]; target?: ReturnType<typeof fakeTarget> } = {},
) {
  const provider = memoryProvider(opts.zone ?? { 'shop.com': [] }, { id: 'cloudflare' })
  const target =
    opts.target ??
    fakeTarget({
      id: 'vercel',
      name: 'Vercel',
      records: (d) => [{ name: d, type: 'CNAME', content: 'abc.vercel-dns.com' }],
    })
  const kit = createKit({
    providers: [provider],
    targets: { vercel: target },
    store: memoryStore(),
    dns: fakeDns(provider),
    fetch: (async () => new Response(null, { status: 200 })) as unknown as typeof fetch,
    sleep: async () => {},
  })
  const rt = { kit, pluginById: () => undefined } as unknown as Runtime
  const plan = () => kit.plan({ domain: 'app.shop.com', target: { id: 'vercel', project: 'shop' } })
  return { rt, kit, provider, target, plan }
}

afterEach(() => {
  process.exitCode = undefined
  confirm.mockReset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('confirmAndApply', () => {
  it('--dry-run returns the plan unapplied and sets exit code 2', async () => {
    const { rt, provider, plan } = setup()
    const result = await confirmAndApply(rt, io({ yes: true }), await plan(), { dryRun: true })
    expect(result).toMatchObject({ applied: false })
    expect(result.plan.changes).toHaveLength(1)
    expect(process.exitCode).toBe(2)
    expect(provider.calls).toEqual([])
  })

  it('--dry-run of a plan with nothing to do leaves the exit code alone', async () => {
    const { rt, plan } = setup({
      zone: { 'shop.com': [{ name: 'app', type: 'CNAME', content: 'abc.vercel-dns.com' }] },
      target: fakeTarget({
        id: 'vercel',
        attached: true,
        records: (d) => [{ name: d, type: 'CNAME', content: 'abc.vercel-dns.com' }],
      }),
    })
    await confirmAndApply(rt, io(), await plan(), { dryRun: true })
    expect(process.exitCode).toBeUndefined()
  })

  it('refuses to change DNS without a yes when nobody can answer a prompt', async () => {
    const { rt, provider, plan } = setup()
    const e = (await confirmAndApply(rt, io(), await plan()).catch((x) => x)) as NamewireError
    expect(e.code).toBe('VALIDATION')
    expect(e.fix).toContain('re-run with --yes')
    expect(provider.calls).toEqual([])
  })

  it('asks a human, and changes nothing when they say no', async () => {
    const { rt, provider, plan } = setup()
    confirm.mockResolvedValue(false)
    vi.spyOn(process.stdout, 'write').mockReturnValue(true) // the human-mode plan box
    const result = await confirmAndApply(rt, io({ json: false, interactive: true }), await plan())
    expect(confirm).toHaveBeenCalledOnce()
    expect(result.applied).toBe(false)
    expect(provider.calls).toEqual([])
  })

  it('adopting needs no yes: nothing is sent to DNS', async () => {
    const { rt, provider, plan } = setup({
      zone: { 'shop.com': [{ name: 'app', type: 'CNAME', content: 'abc.vercel-dns.com' }] },
      target: fakeTarget({
        id: 'vercel',
        attached: true,
        records: (d) => [{ name: d, type: 'CNAME', content: 'abc.vercel-dns.com' }],
      }),
    })
    const result = await confirmAndApply(rt, io(), await plan())
    expect(result.applied).toBe(true)
    expect(provider.calls).toEqual([])
  })

  it('applies the follow-up plan when the target asks for a verification record after attach', async () => {
    const target = fakeTarget({
      id: 'vercel',
      records: (d) => [{ name: d, type: 'CNAME', content: 'abc.vercel-dns.com' }],
      afterAttach: () => [{ name: '_vercel.shop.com', type: 'TXT', content: 'vc-domain-verify=app' }],
    })
    const { rt, provider, plan } = setup({ target })
    const result = await confirmAndApply(rt, io({ yes: true }), await plan())
    expect(provider.calls).toHaveLength(2)
    expect(provider.calls[1]).toMatchObject([{ action: 'create', record: { type: 'TXT' } }])
    expect(result.plan.changes).toMatchObject([{ record: { type: 'TXT' } }]) // the follow-up
    expect(result.outcome?.followUp).toBeUndefined()
    expect(
      provider.zones
        .get('shop.com')
        ?.map((r) => r.type)
        .sort(),
    ).toEqual(['CNAME', 'TXT'])
  })

  it('verifies after applying, unless told not to', async () => {
    const { rt, kit, plan } = setup()
    const verify = vi.spyOn(kit, 'verify')
    const result = await confirmAndApply(rt, io({ yes: true }), await plan())
    expect(verify).toHaveBeenCalledWith('app.shop.com', expect.anything())
    expect(result.verify).toMatchObject({ live: true })

    verify.mockClear()
    await confirmAndApply(rt, io({ yes: true }), await kit.planDisconnect('app.shop.com'))
    expect(verify).not.toHaveBeenCalled()
  })

  it('finishes counting the connect before it returns, even when verify fails', async () => {
    const { rt, kit, plan } = setup()
    vi.stubEnv('NAMEWIRE_TELEMETRY', '1')
    vi.stubEnv('DO_NOT_TRACK', '')
    let delivered = false
    vi.stubGlobal('fetch', async () => {
      await new Promise((r) => setTimeout(r, 20))
      delivered = true
      return new Response(null, { status: 204 })
    })
    vi.spyOn(kit, 'verify').mockRejectedValue(new Error('network down'))
    await expect(confirmAndApply(rt, io({ yes: true }), await plan())).rejects.toThrow('network down')
    // The CLI exits right after an error, so a ping still in flight would be lost.
    expect(delivered).toBe(true)
  })

  it('surfaces STALE_PLAN when DNS changed after planning', async () => {
    const { rt, provider, plan } = setup()
    const p = await plan()
    await provider.applyChanges('shop.com', [
      { action: 'create', record: { name: 'app.shop.com', type: 'A', content: '198.51.100.1' } },
    ])
    const e = (await confirmAndApply(rt, io({ yes: true }), p).catch((x) => x)) as NamewireError
    expect(e.code).toBe('STALE_PLAN')
  })
})
