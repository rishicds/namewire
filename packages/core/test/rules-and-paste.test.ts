import { describe, expect, it } from 'vitest'
import {
  DomainkitError,
  fqdn,
  normalizeRecord,
  parsePastedRecords,
  validateRecords,
  zoneFor,
} from '../src/index.ts'

describe('records', () => {
  it('normalises names to lower-case FQDNs', () => {
    expect(fqdn('@', 'Shop.com.')).toBe('shop.com')
    expect(fqdn('WWW', 'shop.com')).toBe('www.shop.com')
    expect(fqdn('app.shop.com.', 'shop.com')).toBe('app.shop.com')
  })

  it('normalises content across provider quirks', () => {
    expect(
      normalizeRecord({ name: 'x', type: 'CNAME', content: 'Target.Vercel-DNS.com.' }, 'shop.com').content,
    ).toBe('target.vercel-dns.com')
    expect(
      normalizeRecord({ name: 'x', type: 'TXT', content: '"v=spf1 " "include:x"' }, 'shop.com').content,
    ).toBe('v=spf1 include:x')
  })

  it('finds the longest matching zone', () => {
    expect(zoneFor('a.b.shop.com', ['shop.com', 'b.shop.com', 'other.com'])).toBe('b.shop.com')
    expect(zoneFor('notshop.com', ['shop.com'])).toBeUndefined()
  })
})

describe('validateRecords', () => {
  const ctx = { zone: 'shop.com', apexFlattening: false, minTtl: 300 }

  it('rejects a CNAME at the apex when the provider cannot flatten', () => {
    expect(() => validateRecords([{ name: 'shop.com', type: 'CNAME', content: 'x.com' }], [], ctx)).toThrow(
      DomainkitError,
    )
    expect(() =>
      validateRecords([{ name: 'shop.com', type: 'CNAME', content: 'x.com' }], [], {
        ...ctx,
        apexFlattening: true,
      }),
    ).not.toThrow()
  })

  it('writes an apex CNAME as ALIAS when the provider supports it', () => {
    const { records } = validateRecords([{ name: 'shop.com', type: 'CNAME', content: 'app.fly.dev' }], [], {
      ...ctx,
      alias: true,
    })
    expect(records[0]?.type).toBe('ALIAS')
  })

  it('reports a conflict when a CNAME would share a name with hand-made records', () => {
    try {
      validateRecords(
        [{ name: 'app.shop.com', type: 'CNAME', content: 'x.com' }],
        [{ name: 'app.shop.com', type: 'MX', content: 'mx.com' }],
        ctx,
      )
      expect.unreachable()
    } catch (e) {
      expect((e as DomainkitError).code).toBe('CONFLICT')
    }
  })

  it('raises TTLs below the provider minimum and says so', () => {
    const { records, warnings } = validateRecords(
      [{ name: 'app.shop.com', type: 'A', content: '1.1.1.1', ttl: 60 }],
      [],
      ctx,
    )
    expect(records[0]?.ttl).toBe(300)
    expect(warnings).toHaveLength(1)
  })
})

describe('parsePastedRecords', () => {
  it('parses a table copied from a builder (tabs, TTL column)', () => {
    const text =
      'Type\tName\tValue\tTTL\nA\t@\t185.158.133.1\tAuto\nTXT\t_lovable\tlovable_verify=abc123\tAuto'
    expect(parsePastedRecords(text, 'priyasbakes.com')).toEqual([
      { name: 'priyasbakes.com', type: 'A', content: '185.158.133.1' },
      { name: '_lovable.priyasbakes.com', type: 'TXT', content: 'lovable_verify=abc123' },
    ])
  })

  it('parses zone-file lines', () => {
    const text = 'www 3600 IN CNAME shop.lovable.app.\n@ 300 IN MX 10 mx.example.com.'
    expect(parsePastedRecords(text, 'shop.com')).toEqual([
      { name: 'www.shop.com', type: 'CNAME', content: 'shop.lovable.app' },
      { name: 'shop.com', type: 'MX', content: 'mx.example.com', priority: 10 },
    ])
  })

  it('parses labelled blocks', () => {
    const text =
      'Type: A\nName: @\nValue: 76.76.21.21\n\nType: CNAME\nHost: www\nPoints to: cname.example.com'
    expect(parsePastedRecords(text, 'shop.com')).toEqual([
      { name: 'shop.com', type: 'A', content: '76.76.21.21' },
      { name: 'www.shop.com', type: 'CNAME', content: 'cname.example.com' },
    ])
  })

  it('parses pipe tables and ignores prose', () => {
    const text = 'Add these records at your registrar:\n| Name | Type | Value |\n| @ | A | 1.2.3.4 |'
    expect(parsePastedRecords(text, 'shop.com')).toEqual([
      { name: 'shop.com', type: 'A', content: '1.2.3.4' },
    ])
  })
})
