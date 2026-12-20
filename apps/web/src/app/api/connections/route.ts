import type { Credentials } from '@rishicds/namewire-core'
import { requireUser } from '@/lib/server/auth'
import { deleteConnection, listConnections, saveConnection } from '@/lib/server/db'
import { errorResponse, pluginById } from '@/lib/server/kit'

/** Linked accounts, without their keys. */
export async function GET() {
  const user = await requireUser()
  if (user instanceof Response) return user
  const rows = await listConnections(user)
  return Response.json({
    connections: rows.map((r) => ({
      pluginId: r.pluginId,
      name: pluginById(r.pluginId)?.name ?? r.pluginId,
      createdAt: r.createdAt,
    })),
  })
}

/** Test a key with one read call, then store it encrypted. The key is never sent back. */
export async function POST(request: Request) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const body = (await request.json().catch(() => null)) as {
    pluginId?: unknown
    credentials?: Record<string, unknown>
  } | null
  const plugin = typeof body?.pluginId === 'string' ? pluginById(body.pluginId) : undefined
  if (!plugin) return Response.json({ error: { message: 'Unknown company.' } }, { status: 400 })

  const creds: Credentials = {}
  for (const f of plugin.credentials) {
    const v = body?.credentials?.[f.key]
    if (typeof v === 'string' && v.trim()) creds[f.key] = v.trim()
    else if (!f.optional)
      return Response.json({ error: { message: `Fill in ${f.label}.`, fix: '' } }, { status: 400 })
  }
  try {
    // Same check as `namewire login`. ponytail: target keys are checked on first use, like the CLI.
    const domains = plugin.kind === 'provider' ? (await plugin.create(creds).listDomains()).length : undefined
    await saveConnection(user, plugin.id, creds)
    return Response.json({ pluginId: plugin.id, name: plugin.name, domains })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function DELETE(request: Request) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const pluginId = new URL(request.url).searchParams.get('plugin') ?? ''
  await deleteConnection(user, pluginId)
  return new Response(null, { status: 204 })
}
