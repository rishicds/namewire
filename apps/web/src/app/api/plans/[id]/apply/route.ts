import { requireUser } from '@/lib/server/auth'
import { bumpCount } from '@/lib/server/db'
import { errorResponse, kitFor } from '@/lib/server/kit'

export const maxDuration = 60

/**
 * Apply a plan the user approved, by ID. The kit re-reads live records and refuses a stale
 * plan, takes a snapshot, attaches on the platform, then writes. Same path as `namewire connect`.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const { id } = await params
  if (!/^plan_[a-z0-9]+$/.test(id))
    return Response.json({ error: { message: 'Bad plan ID.' } }, { status: 400 })
  try {
    const outcome = await (await kitFor(user)).apply(id, { timeoutMs: 30_000 })
    // The connect already happened, so a failed count must not fail the request; log it instead.
    if (!outcome.followUp && outcome.plan.kind === 'connect')
      await bumpCount('web').catch((e) => console.error('connect count: save failed', e))
    return Response.json({ outcome })
  } catch (e) {
    return errorResponse(e)
  }
}
