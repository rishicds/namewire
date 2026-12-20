import { NamewireError } from '@rishicds/namewire-core'

/**
 * Service-account auth without a Google SDK: sign a JWT with RS256 through Web Crypto and trade it for an
 * access token (https://developers.google.com/identity/protocols/oauth2/service-account#httprest).
 */

export const TOKEN_URL = 'https://oauth2.googleapis.com/token'
export const SCOPE = 'https://www.googleapis.com/auth/ndev.clouddns.readwrite'

const KEY_FIX =
  'Download a JSON key: Google Cloud console → IAM & Admin → Service accounts → your account → Keys → ' +
  'Add key → Create new key → JSON. Then run `namewire login gcp` with the file’s path.'

export interface ServiceAccountKey {
  client_email: string
  private_key: string
  project_id?: string
}

export function parseKey(json: string): ServiceAccountKey {
  let key: Partial<ServiceAccountKey>
  try {
    key = JSON.parse(json) as Partial<ServiceAccountKey>
  } catch (cause) {
    throw new NamewireError('NOT_CONFIGURED', 'The Google Cloud key is not valid JSON.', {
      fix: KEY_FIX,
      cause,
    })
  }
  if (typeof key.client_email !== 'string' || typeof key.private_key !== 'string')
    throw new NamewireError('NOT_CONFIGURED', 'That JSON is not a service-account key.', { fix: KEY_FIX })
  return key as ServiceAccountKey
}

/** The key itself (JSON) or the path to its file, as in `GOOGLE_APPLICATION_CREDENTIALS`. */
export async function loadKey(value: string): Promise<ServiceAccountKey> {
  const v = value.trim()
  if (v.startsWith('{')) return parseKey(v)
  // Only a key *path* needs the filesystem. node:fs is imported here, lazily, so the plugin module still
  // loads where it doesn't exist (bundlers, the browser); providers only ever run this from the CLI.
  const { readFile } = await import('node:fs/promises')
  let text: string
  try {
    text = await readFile(v, 'utf8')
  } catch (cause) {
    throw new NamewireError('NOT_CONFIGURED', `Could not read the Google Cloud key file at ${v}.`, {
      fix: `Check the path, or set GOOGLE_APPLICATION_CREDENTIALS to where the JSON key now lives. ${KEY_FIX}`,
      cause,
    })
  }
  return parseKey(text)
}

const encoder = new TextEncoder()

const base64url = (bytes: Uint8Array) => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// Keys pasted through env vars sometimes keep `\n` as two characters; drop those with the real whitespace.
const pemToDer = (pem: string) =>
  Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\\n|\s/g, '')), (c) => c.charCodeAt(0))

/** A signed JWT asking for the Cloud DNS read-write scope, valid for the maximum one hour. */
export async function signJwt(key: ServiceAccountKey, now = Date.now()): Promise<string> {
  const iat = Math.floor(now / 1000)
  const part = (o: object) => base64url(encoder.encode(JSON.stringify(o)))
  const input = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: key.client_email, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600 })}`
  let signer: CryptoKey
  try {
    signer = await crypto.subtle.importKey(
      'pkcs8',
      pemToDer(key.private_key),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    )
  } catch (cause) {
    throw new NamewireError(
      'NOT_CONFIGURED',
      'The private key in the Google Cloud key file could not be read.',
      {
        fix: KEY_FIX,
        cause,
      },
    )
  }
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', signer, encoder.encode(input))
  return `${input}.${base64url(new Uint8Array(signature))}`
}

export interface TokenOptions {
  fetch?: typeof fetch
  now?: () => number
}

/** Returns a function that hands out an access token, minting a new one only when the cached one is about to expire. */
export function serviceAccountToken(key: ServiceAccountKey, opts: TokenOptions = {}): () => Promise<string> {
  const doFetch = opts.fetch ?? globalThis.fetch
  const clock = opts.now ?? Date.now
  let cached: { token: string; expiresAt: number } | undefined

  return async () => {
    const now = clock()
    if (cached && now < cached.expiresAt - 60_000) return cached.token
    const body = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: await signJwt(key, now),
    })
    let res: Response
    try {
      res = await doFetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body,
      })
    } catch (cause) {
      throw new NamewireError('NETWORK', 'Could not reach Google to sign in.', { cause })
    }
    const json = (await res.json().catch(() => undefined)) as
      | { access_token?: string; expires_in?: number; error?: string; error_description?: string }
      | undefined
    if (!res.ok || !json?.access_token) {
      throw new NamewireError(
        'AUTH_FAILED',
        `Google refused the service-account key: ${json?.error_description ?? json?.error ?? `HTTP ${res.status}`}`,
        {
          fix: `The key may have been deleted or disabled, or the machine clock is off. ${KEY_FIX}`,
          details: json,
        },
      )
    }
    cached = { token: json.access_token, expiresAt: now + (json.expires_in ?? 3600) * 1000 }
    return cached.token
  }
}
