import { bumpCount, readCounts } from '@/lib/server/db'

/**
 * Tally of finished connects: the CLI and MCP server POST here (`countConnect` in core),
 * the web app counts its own in the apply route. Nothing about who sent it is stored.
 */
// ponytail: anyone can POST, so the number can be inflated; add rate limiting if that matters.

const VIA = new Set(['cli', 'mcp'])

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { via?: unknown } | null
  const via = body?.via
  if (typeof via !== 'string' || !VIA.has(via)) {
    return Response.json({ error: 'via must be "cli" or "mcp".' }, { status: 400 })
  }
  await bumpCount(via).catch(() => {})
  return new Response(null, { status: 204 })
}

export async function GET() {
  const counts = await readCounts().catch(() => ({}) as Record<string, number>)
  const connected = Object.values(counts).reduce((a, b) => a + b, 0)
  return Response.json(
    { connected, ...counts },
    { headers: { 'cache-control': 'public, max-age=60, s-maxage=60' } },
  )
}
