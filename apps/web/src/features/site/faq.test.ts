import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TOC, type TocItem } from '@/features/docs/data'
import { PROVIDERS, TARGETS } from '@/features/landing/data'
import { FAQ, LIVE_PROVIDERS, LIVE_SITES, SOON } from './faq'

const docsIds = new Set<string>()
const walk = (items: TocItem[]) => {
  for (const i of items) {
    docsIds.add(i.id)
    walk(i.children ?? [])
  }
}
walk(TOC)

// Landing section ids are written as id="…" in the landing components.
const landingDir = join(import.meta.dirname, '../landing')
const landingIds = new Set(
  readdirSync(landingDir)
    .filter((f) => f.endsWith('.tsx'))
    .flatMap((f) =>
      [...readFileSync(join(landingDir, f), 'utf8').matchAll(/\bid="([\w-]+)"/g)].map((m) => m[1]),
    ),
)
const ROUTES = new Set(['/', '/docs', '/connect', '/design'])

describe('Wire FAQ', () => {
  const links = FAQ.flatMap((f) => (f.links ?? []).map((l) => ({ ...l, id: f.id })))

  it.each(links.filter((l) => l.href.startsWith('/')))('$id → $href resolves', ({ href }) => {
    const [path = '', hash] = href.split('#')
    expect(ROUTES.has(path || '/')).toBe(true)
    if (hash) expect(path === '/docs' ? docsIds.has(hash) : landingIds.has(hash)).toBe(true)
  })

  it('links outside the site go to https', () => {
    for (const l of links.filter((l) => !l.href.startsWith('/'))) expect(l.href).toMatch(/^https:\/\//)
  })

  it('names every provider and site from the coverage data, so counts never go stale', () => {
    const sites = TARGETS.flatMap((t) => t.names)
    expect(LIVE_PROVIDERS).toHaveLength(PROVIDERS.filter((p) => p.release === 'live').length)
    expect(LIVE_SITES).toHaveLength(sites.filter((t) => t.release === 'live').length)
    expect(SOON).toHaveLength([...PROVIDERS, ...sites].filter((p) => p.release === 'soon').length)
    const answer = FAQ.find((f) => f.id === 'coverage')?.a ?? ''
    for (const name of [...LIVE_PROVIDERS, ...LIVE_SITES, ...SOON]) expect(answer).toContain(name)
  })

  it('keeps ids unique and answers short', () => {
    expect(new Set(FAQ.map((f) => f.id)).size).toBe(FAQ.length)
    for (const f of FAQ.filter((f) => f.id !== 'coverage')) {
      expect(f.a.split(/(?<=[.!?])\s+/).length).toBeLessThanOrEqual(3)
    }
  })
})
