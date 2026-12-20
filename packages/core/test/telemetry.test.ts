import { afterEach, describe, expect, it, vi } from 'vitest'
import { COUNT_URL, countConnect } from '../src/app/telemetry.ts'

afterEach(() => vi.unstubAllGlobals())

describe('countConnect', () => {
  it('posts only the surface name: no domain, no ID', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetch)
    await countConnect('cli', {})
    expect(fetch).toHaveBeenCalledOnce()
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(COUNT_URL)
    expect(JSON.parse(init.body as string)).toEqual({ via: 'cli' })
  })

  it.each([{ NAMEWIRE_TELEMETRY: '0' }, { NAMEWIRE_TELEMETRY: 'false' }, { DO_NOT_TRACK: '1' }])(
    'sends nothing with %o',
    async (env) => {
      const fetch = vi.fn()
      vi.stubGlobal('fetch', fetch)
      await countConnect('mcp', env)
      expect(fetch).not.toHaveBeenCalled()
    },
  )

  it('never throws when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await expect(countConnect('cli', {})).resolves.toBeUndefined()
  })
})
