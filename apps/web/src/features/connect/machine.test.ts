import { describePlan, formatChange } from '@rishicds/namewire-core'
import { describe, expect, it } from 'vitest'
import { detectCompanies } from './catalog'
import {
  type Action,
  buildPlan,
  canContinue,
  initialState,
  nextNeed,
  planInput,
  reducer,
  type WizardState,
} from './machine'

const run = (...actions: Action[]) => actions.reduce(reducer, initialState)
const LOVABLE = `Type: A\nName: @\nValue: 185.158.133.1\n\nType: TXT\nName: _lovable\nValue: lovable_verify=abc123`

describe('connect wizard', () => {
  it('walks Priya from Lovable to a plan in plain words', () => {
    const s = run(
      { type: 'pickPlatform', id: 'lovable' },
      { type: 'paste', text: LOVABLE },
      { type: 'next' },
      { type: 'hasDomain', value: false },
      { type: 'chooseDomain', domain: 'RishiPaul.com', companyId: 'cloudflare' },
      { type: 'next' },
      { type: 'accountConnected', label: 'Cloudflare' },
      { type: 'next' },
    )
    expect(s.step).toBe(3)
    const { plan } = buildPlan(s, 'p1', new Date(0))
    expect(plan && describePlan(plan).headline).toBe('Point rishipaul.com at your Lovable site.')
    expect(plan?.changes.map(formatChange)).toEqual([
      '+ A rishipaul.com → 185.158.133.1',
      '+ TXT _lovable.rishipaul.com → lovable_verify=abc123',
    ])
  })

  it('will not continue without something to point at', () => {
    const s = run({ type: 'pickPlatform', id: 'bolt' }, { type: 'paste', text: 'hello' }, { type: 'next' })
    expect(s.step).toBe(0)
    expect(
      canContinue(run({ type: 'pickPlatform', id: 'server' }, { type: 'serverIp', ip: '999.1.1.1' })),
    ).toBe(false)
    expect(
      canContinue(run({ type: 'pickPlatform', id: 'server' }, { type: 'serverIp', ip: '203.0.113.7' })),
    ).toBe(true)
  })

  it('warns in the plan that a server needs an address that never changes', () => {
    const s = run(
      { type: 'pickPlatform', id: 'server' },
      { type: 'serverIp', ip: '203.0.113.7' },
      { type: 'chooseDomain', domain: 'shop.com', companyId: 'cloudflare' },
    )
    const { plan } = buildPlan(s, 'p3', new Date(0))
    expect(plan?.warnings).toEqual([expect.stringMatching(/never changes/)])
  })

  it('forgets the connected account when the domain changes, and locks once running', () => {
    let s: WizardState = run(
      { type: 'chooseDomain', domain: 'a.com', companyId: 'porkbun' },
      { type: 'accountConnected', label: 'Porkbun' },
    )
    expect(
      reducer(s, { type: 'chooseDomain', domain: 'b.com', companyId: 'porkbun' }).accountLabel,
    ).toBeUndefined()
    s = reducer(s, { type: 'phase', phase: 'checking' })
    expect(reducer(s, { type: 'back' })).toBe(s)
    expect(s.step).toBe(4)
  })

  it('explains an apex the domain company cannot point, without jargon in the message', () => {
    const s = run(
      { type: 'pickPlatform', id: 'other' },
      { type: 'paste', text: '@ CNAME shop.example.net' },
      { type: 'chooseDomain', domain: 'shop.com', companyId: 'porkbun' },
    )
    const { problem } = buildPlan(s, 'p2', new Date(0))
    expect(problem?.message).toMatch(/www\.shop\.com/)
    expect(problem?.message).not.toMatch(/DNS|CNAME|TXT|nameserver/)
  })

  it('connects the company holding the settings, not just the seller', () => {
    const found = detectCompanies({ registrar: 'GoDaddy.com, LLC', nameservers: ['ada.ns.cloudflare.com'] })
    expect(found.registrar?.id).toBe('godaddy')
    expect(found.settings.id).toBe('cloudflare')
    expect(detectCompanies({ nameservers: [] }).settings.method).toBe('manual')
  })

  it('needs a linked account and a project name for one-click platforms', () => {
    const picked = run({ type: 'pickPlatform', id: 'vercel' })
    expect(canContinue(picked)).toBe(false)
    const linked = run(
      { type: 'pickPlatform', id: 'vercel' },
      { type: 'targetLinked' },
      { type: 'project', name: ' shop ' },
    )
    expect(canContinue(linked)).toBe(true)
    expect(planInput({ ...linked, domain: 'shop.com', companyId: 'cloudflare' })).toEqual({
      domain: 'shop.com',
      provider: 'cloudflare',
      target: { id: 'vercel', project: 'shop' },
    })
    // Switching platform forgets the link and project.
    expect(canContinue(reducer(linked, { type: 'pickPlatform', id: 'netlify' }))).toBe(false)
  })

  it('sends pasted settings as records, and a server as its address', () => {
    const pasted = run({ type: 'pickPlatform', id: 'lovable' }, { type: 'paste', text: LOVABLE })
    expect(planInput({ ...pasted, domain: 'shop.com', companyId: 'porkbun' }).records).toHaveLength(2)
    const ip = run({ type: 'pickPlatform', id: 'server' }, { type: 'serverIp', ip: '203.0.113.7' })
    expect(planInput({ ...ip, domain: 'shop.com', companyId: 'porkbun' }).target).toEqual({
      id: 'server',
      project: '203.0.113.7',
    })
  })

  it('a follow-up plan or a failure brings the user back to Review', () => {
    const running = reducer({ ...initialState, step: 3 }, { type: 'phase', phase: 'checking' })
    const failed = reducer(running, { type: 'failed', message: 'DNS changed' })
    expect(failed).toMatchObject({ phase: 'idle', step: 3, error: 'DNS changed' })
    const { plan } = buildPlan(
      run(
        { type: 'pickPlatform', id: 'lovable' },
        { type: 'paste', text: LOVABLE },
        { type: 'chooseDomain', domain: 'a.com', companyId: 'porkbun' },
      ),
      'p9',
      new Date(0),
    )
    if (!plan) throw new Error('no plan')
    const again = reducer(running, { type: 'followUp', plan })
    expect(again).toMatchObject({ phase: 'idle', step: 3, followUp: plan })
  })

  it('says what each step still needs before Continue works', () => {
    expect(nextNeed(initialState)).toBe('Pick where your site is.')
    expect(nextNeed(run({ type: 'pickPlatform', id: 'vercel' }))).toBe('Link Vercel to continue.')
    expect(nextNeed(run({ type: 'pickPlatform', id: 'vercel' }, { type: 'targetLinked' }))).toBe(
      'Add your project’s name on Vercel.',
    )
    expect(nextNeed(run({ type: 'pickPlatform', id: 'lovable' }))).toBe('Paste what Lovable shows you.')
    expect(nextNeed(run({ type: 'pickPlatform', id: 'server' }))).toBe('Add your server’s address.')
    const ready = run({ type: 'pickPlatform', id: 'lovable' }, { type: 'paste', text: LOVABLE })
    expect(nextNeed(ready)).toBeUndefined()
    expect(
      nextNeed(
        run({ type: 'pickPlatform', id: 'lovable' }, { type: 'paste', text: LOVABLE }, { type: 'next' }),
      ),
    ).toBe('Tell us whether you have a domain.')
  })
})
