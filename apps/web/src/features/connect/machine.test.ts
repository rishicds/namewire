import { describePlan, formatChange } from '@rishicds/namewire-core'
import { describe, expect, it } from 'vitest'
import { detectCompanies } from './catalog'
import { type Action, buildPlan, canContinue, initialState, reducer, type WizardState } from './machine'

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
})
