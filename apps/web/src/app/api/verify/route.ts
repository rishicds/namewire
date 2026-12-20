import { type DnsRecord, httpsAnswers, recordsAnswer } from '@rishicds/namewire-core'
import { nodeDns } from '@rishicds/namewire-core/node'
import { requireUser } from '@/lib/server/auth'
import { errorResponse, isDomain, kitFor } from '@/lib/server/kit'

export const maxDuration = 30

/** One short look: does DNS answer, is HTTPS up. The wizard polls this to move Checking → Securing → Live. */
export async function GET(request: Request) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const domain = new URL(request.url).searchParams.get('domain') ?? ''
  if (!isDomain(domain)) return Response.json({ error: { message: 'Not a domain.' } }, { status: 400 })
  try {
    const kit = await kitFor(user)
    return Response.json(await kit.verify(domain, { timeoutMs: 10_000 }))
  } catch (e) {
    return errorResponse(e)
  }
}

/**
 * Step-by-step mode: the user added the records by hand, so there is no lock to read.
 * Asks the zone's own nameservers for exactly these records, then tries HTTPS. Read-only.
 */
export async function POST(request: Request) {
  const user = await requireUser()
  if (user instanceof Response) return user
  const body = (await request.json().catch(() => null)) as {
    domain?: string
    zone?: string
    records?: DnsRecord[]
  } | null
  // The domain is fetched over HTTPS below: only public names, never an IP or internal host.
  if (
    !isDomain(body?.domain) ||
    !isDomain(body.zone) ||
    !Array.isArray(body.records) ||
    body.records.length > 20
  )
    return Response.json({ error: { message: 'Nothing to check.' } }, { status: 400 })
  const dns = await recordsAnswer(nodeDns(), body.zone, body.records).catch(() => false)
  const https = dns && (await httpsAnswers(fetch, body.domain).catch(() => false))
  return Response.json({ dns, https, live: dns && https })
}
