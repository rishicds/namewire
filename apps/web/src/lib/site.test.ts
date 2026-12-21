import { afterEach, expect, it, vi } from 'vitest'
import { getDownloadCount } from './site'

afterEach(() => vi.unstubAllGlobals())

it('reads the engine package’s total npm downloads since first publish', async () => {
  const fetch = vi.fn(async (_url: string) =>
    Response.json({ downloads: 1264, package: '@rishicds/namewire-core' }),
  )
  vi.stubGlobal('fetch', fetch)
  expect(await getDownloadCount(new Date('2026-12-20T10:00:00Z'))).toBe(1264)
  expect(fetch.mock.calls[0]?.[0]).toBe(
    'https://api.npmjs.org/downloads/point/2026-12-01:2026-12-20/@rishicds/namewire-core',
  )
})

it('hides the number when npm fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('down', { status: 503 })),
  )
  expect(await getDownloadCount()).toBeNull()
})
