import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { NamewireError } from '@rishicds/namewire-core'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  loadKey,
  SCOPE,
  type ServiceAccountKey,
  serviceAccountToken,
  signJwt,
  TOKEN_URL,
} from '../src/auth.ts'

let key: ServiceAccountKey
let publicKey: CryptoKey

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )
  const der = Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64')
  const pem = `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g)?.join('\n')}\n-----END PRIVATE KEY-----\n`
  key = { client_email: 'namewire@proj-1.iam.gserviceaccount.com', private_key: pem, project_id: 'proj-1' }
  publicKey = pair.publicKey
})

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))

describe('signJwt', () => {
  it('signs an RS256 assertion for the Cloud DNS scope that the public key verifies', async () => {
    const jwt = await signJwt(key, 1_700_000_000_000)
    const [header, claims, signature] = jwt.split('.') as [string, string, string]
    expect(decode(header)).toEqual({ alg: 'RS256', typ: 'JWT' })
    expect(decode(claims)).toEqual({
      iss: key.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: 1_700_000_000,
      exp: 1_700_003_600,
    })
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      Buffer.from(signature, 'base64url'),
      new TextEncoder().encode(`${header}.${claims}`),
    )
    expect(ok).toBe(true)
  })

  it('accepts a key whose newlines arrived as literal \\n', async () => {
    await expect(signJwt({ ...key, private_key: key.private_key.replace(/\n/g, '\\n') })).resolves.toMatch(
      /\..+\./,
    )
  })

  it('explains a broken private key', async () => {
    await expect(signJwt({ ...key, private_key: 'nope' })).rejects.toMatchObject({ code: 'NOT_CONFIGURED' })
  })
})

describe('loadKey', () => {
  it('reads the JSON itself or a path to it', async () => {
    const json = JSON.stringify({ type: 'service_account', ...key })
    expect(await loadKey(json)).toMatchObject({ client_email: key.client_email, project_id: 'proj-1' })
    const file = join(await mkdtemp(join(tmpdir(), 'namewire-gcp-')), 'key.json')
    await writeFile(file, json)
    expect(await loadKey(file)).toMatchObject({ client_email: key.client_email })
  })

  it('says what is wrong with a bad key', async () => {
    await expect(loadKey('{"type":"authorized_user"}')).rejects.toMatchObject({ code: 'NOT_CONFIGURED' })
    await expect(loadKey('/no/such/key.json')).rejects.toMatchObject({ code: 'NOT_CONFIGURED' })
  })
})

describe('serviceAccountToken', () => {
  function tokenServer(response: () => [number, unknown]) {
    const bodies: URLSearchParams[] = []
    const fetch = (async (url: string, init: RequestInit) => {
      expect(url).toBe(TOKEN_URL)
      bodies.push(init.body as URLSearchParams)
      const [status, json] = response()
      return new Response(JSON.stringify(json), { status })
    }) as typeof globalThis.fetch
    return { fetch, bodies }
  }

  it('trades a JWT for a token and reuses it until shortly before it expires', async () => {
    let n = 0
    const { fetch, bodies } = tokenServer(() => [200, { access_token: `tok${++n}`, expires_in: 3600 }])
    let now = 1_700_000_000_000
    const token = serviceAccountToken(key, { fetch, now: () => now })

    expect(await token()).toBe('tok1')
    expect(bodies[0]?.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer')
    expect(bodies[0]?.get('assertion')?.split('.')).toHaveLength(3)

    now += 30 * 60_000
    expect(await token()).toBe('tok1')
    expect(bodies).toHaveLength(1)

    now += 30 * 60_000 // past expiry minus the one-minute margin
    expect(await token()).toBe('tok2')
    expect(bodies).toHaveLength(2)
  })

  it('maps a refused key to AUTH_FAILED', async () => {
    const { fetch } = tokenServer(() => [
      400,
      { error: 'invalid_grant', error_description: 'Invalid JWT Signature.' },
    ])
    const err = (await serviceAccountToken(key, { fetch })().catch((e) => e)) as NamewireError
    expect(err.code).toBe('AUTH_FAILED')
    expect(err.message).toContain('Invalid JWT Signature.')
  })
})
