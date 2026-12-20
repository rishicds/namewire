import { pluginById, publicPlugin } from '@/lib/server/kit'

/** The fields a plugin's key form needs. Public: it is the same list the CLI's `login` asks for. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const plugin = pluginById((await params).id)
  if (!plugin) return Response.json({ error: 'Unknown company.' }, { status: 404 })
  return Response.json(publicPlugin(plugin))
}
