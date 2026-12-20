import { afterEach, expect, it, vi } from 'vitest'
import { getDownloadCount } from './site'

afterEach(() => vi.unstubAllGlobals())

it('reads the total npm downloads since first publish', async () => {
  const fetch = vi.fn(async (_url: string) => Response.json({ downloads: 312, package: 'namewire' }))
  vi.stubGlobal('fetch', fetch)
  expect(await getDownloadCount(new Date('2026-12-20T10:00:00Z'))).toBe(312)
  expect(fetch.mock.calls[0]?.[0]).toBe(
    'https://api.npmjs.org/downloads/point/2026-12-01:2026-12-20/namewire',
  )
})

it('hides the number when npm fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('down', { status: 503 })),
  )
  expect(await getDownloadCount()).toBeNull()
})
