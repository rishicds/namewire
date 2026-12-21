import { afterEach, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({ bumpCount: vi.fn(), readCounts: vi.fn() }))
vi.mock('@/lib/server/db', () => db)

const { GET, POST } = await import('./route')
const post = (body: unknown) =>
  POST(new Request('http://x/api/count', { method: 'POST', body: JSON.stringify(body) }))

afterEach(() => vi.restoreAllMocks())

it('adds up every surface', async () => {
  db.readCounts.mockResolvedValue({ cli: 2, web: 1 })
  expect(await (await GET()).json()).toEqual({ connected: 3, cli: 2, web: 1 })
})

it('says so when the tally can’t be read, instead of reporting 0', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  db.readCounts.mockRejectedValue(new Error('relation "connect_counts" does not exist'))
  const res = await GET()
  expect(res.status).toBe(503)
  expect(res.headers.get('cache-control')).toBe('no-store')
  expect(console.error).toHaveBeenCalled()
})

it('fails loudly when a count can’t be saved', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  db.bumpCount.mockRejectedValue(new Error('db down'))
  expect((await post({ via: 'cli' })).status).toBe(500)
  expect(console.error).toHaveBeenCalled()
})

it('counts a CLI or MCP connect, and nothing else', async () => {
  db.bumpCount.mockResolvedValue(undefined)
  expect((await post({ via: 'mcp' })).status).toBe(204)
  expect(db.bumpCount).toHaveBeenLastCalledWith('mcp')
  expect((await post({ via: 'web' })).status).toBe(400)
})
