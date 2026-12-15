import type { z } from 'zod'
import { DomainkitError } from '../domain/errors.ts'

/**
 * The one HTTP client every adapter uses: native fetch, retry with backoff on 429/5xx
 * (honouring Retry-After), zod-validated responses, and status codes mapped to
 * domainkit error codes. Adapters add provider-specific mapping via `mapError`.
 */
export interface HttpClientOptions {
  /** Provider or target id, used in error messages. */
  service: string
  baseUrl: string
  headers?: Record<string, string>
  /** Inspect a failed response; return an error to throw it instead of the default mapping. */
  mapError?: (status: number, body: unknown) => DomainkitError | undefined
  fetch?: typeof fetch
  retries?: number
  /** Base backoff in ms. Tests set 0. */
  backoffMs?: number
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Record<string, string | number | boolean | undefined>
  body?: unknown
  headers?: Record<string, string>
}

export type HttpClient = <S extends z.ZodType>(
  path: string,
  schema: S,
  options?: RequestOptions,
) => Promise<z.infer<S>>

export function createHttpClient(opts: HttpClientOptions): HttpClient {
  const doFetch = opts.fetch ?? globalThis.fetch
  const retries = opts.retries ?? 3
  const backoff = opts.backoffMs ?? 500

  return async (path, schema, { method = 'GET', query, body, headers } = {}) => {
    const url = new URL(
      path.startsWith('http') ? path : `${opts.baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`,
    )
    for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v))

    for (let attempt = 0; ; attempt++) {
      let res: Response
      try {
        res = await doFetch(url, {
          method,
          headers: {
            accept: 'application/json',
            ...(body !== undefined && { 'content-type': 'application/json' }),
            ...opts.headers,
            ...headers,
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        })
      } catch (cause) {
        if (attempt < retries) {
          await sleep(backoff * 2 ** attempt)
          continue
        }
        throw new DomainkitError('NETWORK', `Could not reach ${opts.service}.`, { cause })
      }

      const text = await res.text()
      const parsed = safeJson(text)

      if (res.ok) {
        const result = schema.safeParse(parsed)
        if (!result.success) {
          throw new DomainkitError(
            'PROVIDER_ERROR',
            `${opts.service} returned a response domainkit doesn't understand.`,
            {
              details: result.error.issues.slice(0, 3),
            },
          )
        }
        return result.data
      }

      const retryable = res.status === 429 || res.status >= 500
      if (retryable && attempt < retries) {
        const after = Number(res.headers.get('retry-after'))
        await sleep(Number.isFinite(after) && after > 0 ? after * 1000 : backoff * 2 ** attempt)
        continue
      }

      throw opts.mapError?.(res.status, parsed) ?? defaultError(opts.service, res.status, parsed)
    }
  }
}

function defaultError(service: string, status: number, body: unknown): DomainkitError {
  const said = extractMessage(body)
  const message = `${service} said: ${said ?? `HTTP ${status}`}`
  if (status === 401) return new DomainkitError('AUTH_FAILED', message, { details: body })
  if (status === 403)
    return new DomainkitError('AUTH_FAILED', message, {
      fix: `The ${service} key is valid but lacks a permission. Run \`domainkit login\` and tick every listed permission.`,
      details: body,
    })
  if (status === 429) return new DomainkitError('RATE_LIMITED', message, { details: body })
  if (status === 409) return new DomainkitError('CONFLICT', message, { details: body })
  return new DomainkitError('PROVIDER_ERROR', message, { details: body })
}

/** Best effort: pull a human message out of the many error shapes providers use. */
export function extractMessage(body: unknown): string | undefined {
  if (typeof body === 'string') return body.slice(0, 300) || undefined
  if (!body || typeof body !== 'object') return undefined
  const b = body as Record<string, unknown>
  for (const key of ['message', 'error', 'detail', 'error_description']) {
    const v = b[key]
    if (typeof v === 'string') return v
    if (v && typeof v === 'object' && typeof (v as Record<string, unknown>).message === 'string')
      return (v as Record<string, string>).message
  }
  if (Array.isArray(b.errors) && b.errors[0]) return extractMessage(b.errors[0])
  return undefined
}

const safeJson = (text: string): unknown => {
  try {
    return text ? JSON.parse(text) : undefined
  } catch {
    return text
  }
}

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve())
