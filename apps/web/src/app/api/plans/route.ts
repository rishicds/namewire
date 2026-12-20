import { type DnsRecord, describePlan, type PlanRequest } from '@rishicds/namewire-core'
import { requireUser } from '@/lib/server/auth'
import { errorResponse, isDomain, kitFor } from '@/lib/server/kit'

/**
 * Build a real plan: reads the live records with the user's linked account, so adoption,
 * takeovers and the stale-plan hash are exact. Read-only; nothing changes here.
 */
export async function POST(request: Request) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const body = (await request.json().catch(() => null)) as {
    domain?: string
    provider?: string
    target?: { id: string; project: string }
    records?: DnsRecord[]
  } | null
  if (!isDomain(body?.domain))
    return Response.json({ error: { message: 'Pick a domain first.' } }, { status: 400 })
  try {
    const kit = await kitFor(user)
    const req: PlanRequest = {
      domain: body.domain,
      provider: body.provider,
      target: body.target,
      records: body.records,
    }
    const plan = await kit.plan(req)
    return Response.json({ plan, summary: describePlan(plan) })
  } catch (e) {
    return errorResponse(e)
  }
}
