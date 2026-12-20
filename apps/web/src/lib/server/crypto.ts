import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import type { Credentials } from '@rishicds/namewire-core'

// ── Encrypted credentials ─────────────────────────────────────────────────────
// AES-256-GCM. Each user gets their own key, derived from the server's master key
// (TOKEN_ENCRYPTION_KEY, 32 random bytes as base64) and their user id.

function userKey(userId: string): Buffer {
  const master = process.env.TOKEN_ENCRYPTION_KEY
  if (!master) throw new Error('TOKEN_ENCRYPTION_KEY is not set.')
  return Buffer.from(hkdfSync('sha256', Buffer.from(master, 'base64'), userId, 'namewire/connections', 32))
}

export function seal(userId: string, creds: Credentials): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', userKey(userId), iv)
  const body = Buffer.concat([cipher.update(JSON.stringify(creds), 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString('base64')).join('.')
}

export function open(userId: string, sealed: string): Credentials {
  const [iv, tag, body] = sealed.split('.').map((s) => Buffer.from(s, 'base64')) as [Buffer, Buffer, Buffer]
  const decipher = createDecipheriv('aes-256-gcm', userKey(userId), iv)
  decipher.setAuthTag(tag)
  return JSON.parse(Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8'))
}
