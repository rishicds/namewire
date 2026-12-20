import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { checkForUpdate, isNewer } from '../src/update-check.ts'

const registry = (version: string) =>
  vi.fn(async () => new Response(JSON.stringify({ version }), { status: 200 })) as unknown as typeof fetch

describe('update check', () => {
  it('compares versions as numbers', () => {
    expect(isNewer('0.10.0', '0.9.3')).toBe(true)
    expect(isNewer('0.2.0', '0.2.0')).toBe(false)
    expect(isNewer('0.1.9', '0.2.0')).toBe(false)
    expect(isNewer('garbage', '0.2.0')).toBe(false)
  })

  it('asks the registry at most once a day, and reports from the cache', async () => {
    const home = await mkdtemp(join(tmpdir(), 'namewire-update-'))
    const fetch = registry('0.3.0')
    const day0 = new Date('2026-12-20T10:00:00Z')

    // First run: nothing cached yet, so nothing to say; the answer is saved for next time.
    expect(await checkForUpdate({ home, current: '0.2.0', now: day0, fetch })).toBeUndefined()
    expect(fetch).toHaveBeenCalledTimes(1)

    const later = new Date(day0.getTime() + 60 * 60_000)
    expect(await checkForUpdate({ home, current: '0.2.0', now: later, fetch })).toBe('0.3.0')
    expect(fetch).toHaveBeenCalledTimes(1)

    const nextDay = new Date(day0.getTime() + 25 * 60 * 60_000)
    await checkForUpdate({ home, current: '0.3.0', now: nextDay, fetch })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('stays quiet when the registry cannot be reached', async () => {
    const home = await mkdtemp(join(tmpdir(), 'namewire-update-'))
    const offline = vi.fn(async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    expect(await checkForUpdate({ home, current: '0.2.0', now: new Date(), fetch: offline })).toBeUndefined()
  })
})
