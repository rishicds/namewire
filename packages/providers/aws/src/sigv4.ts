/**
 * AWS Signature Version 4 with Web Crypto, so it runs in Node and browsers without the AWS SDK.
 * https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_sigv-create-signed-request.html
 */

export interface AwsCredentials {
  accessKeyId: string
  secretAccessKey: string
  /** Set for temporary (STS, SSO, role) credentials; sent and signed as `x-amz-security-token`. */
  sessionToken?: string
}

export interface SignInput {
  method: string
  url: URL
  /** Extra headers to sign and send, e.g. `content-type`. */
  headers?: Record<string, string>
  body?: string
  region: string
  service: string
  credentials: AwsCredentials
  date: Date
}

const enc = new TextEncoder()
const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const sha256 = async (data: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(data)))

async function hmac(key: ArrayBuffer | Uint8Array<ArrayBuffer>, data: string) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return crypto.subtle.sign('HMAC', k, enc.encode(data))
}

/** RFC 3986 encoding: everything but `A-Z a-z 0-9 - . _ ~`, hex in upper case. */
export const uriEncode = (s: string) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

/** `name=value&…`, each part encoded, sorted by name then value. Use it as the URL's query too. */
export const canonicalQuery = (params: Iterable<readonly [string, string]>) =>
  [...params]
    .map(([k, v]) => [uriEncode(k), uriEncode(v)] as const)
    .sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')

/** The headers to send: the given ones plus `x-amz-date`, the session token and `authorization`. */
export async function signV4(req: SignInput): Promise<Record<string, string>> {
  const amzDate = req.date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
  const day = amzDate.slice(0, 8)
  const headers: Record<string, string> = {}
  for (const [k, v] of Object.entries(req.headers ?? {})) headers[k.toLowerCase()] = v
  headers['x-amz-date'] = amzDate
  if (req.credentials.sessionToken) headers['x-amz-security-token'] = req.credentials.sessionToken

  const signed: Record<string, string> = { ...headers, host: req.url.host }
  const names = Object.keys(signed).sort()
  const canonicalHeaders = names
    .map((n) => `${n}:${String(signed[n]).trim().replace(/\s+/g, ' ')}\n`)
    .join('')
  const signedHeaders = names.join(';')

  const query = req.url.search
    .slice(1)
    .split('&')
    .filter(Boolean)
    .map((p) => {
      const [k = '', v = ''] = p.split('=')
      return [decodeURIComponent(k), decodeURIComponent(v)] as const
    })
  // Non-S3 services encode each path segment twice; URL.pathname has already done it once.
  const path = req.url.pathname.split('/').map(uriEncode).join('/') || '/'

  const canonicalRequest = [
    req.method,
    path,
    canonicalQuery(query),
    canonicalHeaders,
    signedHeaders,
    await sha256(req.body ?? ''),
  ].join('\n')
  const scope = `${day}/${req.region}/${req.service}/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256(canonicalRequest)].join('\n')

  let key = await hmac(enc.encode(`AWS4${req.credentials.secretAccessKey}`), day)
  for (const part of [req.region, req.service, 'aws4_request']) key = await hmac(key, part)
  const signature = hex(await hmac(key, stringToSign))

  headers.authorization = `AWS4-HMAC-SHA256 Credential=${req.credentials.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  return headers
}
