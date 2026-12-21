import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { SITE_URL } from '@/lib/site'
import sitemap from './sitemap'

const APP = dirname(fileURLToPath(import.meta.url))

/** Every page.tsx under app/, as its URL path, except pages that opt out of search (`index: false`). */
function indexablePages(dir = APP): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return indexablePages(path)
    if (e.name !== 'page.tsx' || /index:\s*false/.test(readFileSync(path, 'utf8'))) return []
    const route = relative(APP, dir).split('\\').join('/')
    return [route ? `/${route}` : '']
  })
}

it('lists every page search engines may index', () => {
  const listed = new Set(sitemap().map((e) => e.url))
  const pages = indexablePages()
  expect(pages).toEqual(expect.arrayContaining(['/privacy', '/terms', '/contact']))
  for (const page of pages) expect(listed).toContain(`${SITE_URL}${page}`)
})
