import { describe, expect, it } from 'vitest'
import type { DnsRecord, LiveRecord } from '../src/index.ts'
import { describePlan, diffRecords, diffRemoval, formatChange, hashRecords } from '../src/index.ts'

const cname = (name: string, content: string, id?: string): LiveRecord => ({
  name,
  type: 'CNAME',
  content,
  id,
})
const a = (name: string, content: string, id?: string): LiveRecord => ({ name, type: 'A', content, id })

describe('diffRecords', () => {
  it('adopts a domain that is already correct with zero changes', () => {
    const live = [
      cname('shop.com', 'abc.vercel-dns.com', '1'),
      { name: 'shop.com', type: 'MX', content: 'mx.mail.com', id: '2' } as LiveRecord,
    ]
    const { changes, adopted } = diffRecords({
      desired: [cname('shop.com', 'abc.vercel-dns.com')],
      live,
      managed: [],
    })
    expect(changes).toEqual([])
    expect(adopted).toEqual([live[0]])
  })

  it('creates a new subdomain and leaves everything else alone', () => {
    const live = [
      a('shop.com', '1.1.1.1', '1'),
      { name: 'shop.com', type: 'TXT', content: 'v=spf1', id: '2' } as LiveRecord,
    ]
    const { changes } = diffRecords({
      desired: [cname('app.shop.com', 'x.vercel-dns.com')],
      live,
      managed: [],
    })
    expect(changes).toEqual([{ action: 'create', record: cname('app.shop.com', 'x.vercel-dns.com') }])
  })

  it('updates a pointing record and flags it as a takeover when domainkit did not create it', () => {
    const old = cname('app.shop.com', 'old-host.netlify.app', '7')
    const { changes, takeovers } = diffRecords({
      desired: [cname('app.shop.com', 'new.vercel-dns.com')],
      live: [old],
      managed: [],
    })
    expect(changes).toEqual([
      { action: 'update', from: old, to: cname('app.shop.com', 'new.vercel-dns.com') },
    ])
    expect(takeovers).toEqual([old])
  })

  it('does not flag a takeover when the record is already managed', () => {
    const old = cname('app.shop.com', 'old.vercel-dns.com', '7')
    const { takeovers } = diffRecords({
      desired: [cname('app.shop.com', 'new.vercel-dns.com')],
      live: [old],
      managed: [old],
    })
    expect(takeovers).toEqual([])
  })

  it('switches type: deletes the old A records before creating the CNAME', () => {
    const live = [a('app.shop.com', '1.1.1.1', '1'), a('app.shop.com', '2.2.2.2', '2')]
    const { changes } = diffRecords({
      desired: [cname('app.shop.com', 'x.vercel-dns.com')],
      live,
      managed: [],
    })
    expect(changes.map((c) => c.action)).toEqual(['delete', 'delete', 'create'])
  })

  it('never deletes an unmanaged TXT at the same name; adds alongside it', () => {
    const txt: LiveRecord = { name: '_vercel.shop.com', type: 'TXT', content: 'someone-elses', id: '1' }
    const want: DnsRecord = { name: '_vercel.shop.com', type: 'TXT', content: 'vc-domain-verify=abc' }
    const { changes } = diffRecords({ desired: [want], live: [txt], managed: [] })
    expect(changes).toEqual([{ action: 'create', record: want }])
  })

  it('reconciles a set of A records: keeps matches, replaces the rest', () => {
    const live = [a('shop.com', '1.1.1.1', '1'), a('shop.com', '9.9.9.9', '2')]
    const desired = [a('shop.com', '1.1.1.1'), a('shop.com', '2.2.2.2')]
    const { changes, adopted } = diffRecords({ desired, live, managed: [] })
    expect(adopted).toEqual([live[0]])
    expect(changes).toEqual([{ action: 'update', from: live[1], to: a('shop.com', '2.2.2.2') }])
  })
})

describe('diffRemoval', () => {
  it('removes only records in the lockfile', () => {
    const mine = cname('app.shop.com', 'x.vercel-dns.com', '1')
    const theirs = cname('blog.shop.com', 'ghost.io', '2')
    expect(diffRemoval([mine], [mine, theirs])).toEqual([{ action: 'delete', record: mine }])
  })
})

describe('hashRecords', () => {
  it('ignores order, TTL and names outside the scope', async () => {
    const x = [a('app.shop.com', '1.1.1.1'), cname('www.shop.com', 'y.com')]
    const y = [
      { ...cname('www.shop.com', 'y.com'), ttl: 60 },
      a('app.shop.com', '1.1.1.1'),
      a('other.shop.com', '3.3.3.3'),
    ]
    const scope = ['app.shop.com', 'www.shop.com']
    expect(await hashRecords(x, scope)).toBe(await hashRecords(y, scope))
    expect(await hashRecords(x, scope)).not.toBe(await hashRecords([a('app.shop.com', '2.2.2.2')], scope))
  })
})

describe('rendering', () => {
  it('formats Terraform-style lines', () => {
    expect(formatChange({ action: 'create', record: cname('app.shop.com', 'x.vercel-dns.com') })).toBe(
      '+ CNAME app.shop.com → x.vercel-dns.com',
    )
  })

  it('describes plans in plain words, without record jargon', () => {
    const base = {
      version: 1 as const,
      id: 'plan_x',
      kind: 'connect' as const,
      createdAt: '',
      domain: 'priyasbakes.com',
      zone: 'priyasbakes.com',
      provider: 'cloudflare',
      adopted: [],
      scope: [],
      liveHash: '',
      warnings: [],
    }
    const s = describePlan({
      ...base,
      changes: [{ action: 'create', record: a('priyasbakes.com', '1.2.3.4') }],
      target: { id: 'lovable', name: 'Lovable', project: 'bakery', attach: false },
    })
    expect(s.headline).toBe('Point priyasbakes.com at your Lovable site.')
    expect(s.notes).toContain('Nothing else on the domain changes.')
    expect(describePlan({ ...base, changes: [] }).headline).toBe('No changes. Adopting priyasbakes.com.')
    expect(JSON.stringify(s)).not.toMatch(/CNAME|TXT|nameserver|DNS/)
  })
})
