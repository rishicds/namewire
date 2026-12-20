import { rdapLookup } from '@rishicds/namewire-core'

// One label per dot, letters/digits/hyphens, a real-looking TLD. Validated here because
// this is the trust boundary: the value goes into an outbound URL.
const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/

export async function GET(request: Request) {
  const domain = (new URL(request.url).searchParams.get('domain') ?? '').trim().toLowerCase()
  if (!DOMAIN.test(domain)) {
    return Response.json({ error: 'Type a full domain, like rishipaul.com.' }, { status: 400 })
  }
  try {
    const info = await rdapLookup(domain)
    return Response.json(
      { domain, available: info === null, nameservers: [], ...info },
      // Registry data changes slowly; let the CDN absorb repeat keystrokes.
      { headers: { 'cache-control': 'public, max-age=60, s-maxage=300' } },
    )
  } catch {
    return Response.json(
      { error: 'We couldn’t check that name just now. Try again in a moment.' },
      { status: 502 },
    )
  }
}
