/** Browser client for `GET /api/lookup` (registry lookup via core's rdapLookup). */

export interface LookupResult {
  domain: string
  /** No registry record: very likely free to register. */
  available: boolean
  registrar?: string
  expiresAt?: string
  nameservers: string[]
}

export async function lookupDomain(domain: string, signal?: AbortSignal): Promise<LookupResult> {
  const res = await fetch(`/api/lookup?domain=${encodeURIComponent(domain)}`, { signal })
  const body = (await res.json()) as LookupResult & { error?: string }
  if (!res.ok) throw new Error(body.error ?? 'Something went wrong. Try again.')
  return body
}

/** Loose check before we bother the server: something.tld */
export const looksLikeDomain = (s: string) => /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(s.trim())
