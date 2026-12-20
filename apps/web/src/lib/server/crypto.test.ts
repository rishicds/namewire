import { randomBytes } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { open, seal } from './crypto'

beforeAll(() => {
  process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64')
})

describe('stored keys', () => {
  it('round-trip for their owner and never appear in the stored text', () => {
    const sealed = seal('user_a', { token: 'cf-secret-123' })
    expect(sealed).not.toContain('cf-secret-123')
    expect(open('user_a', sealed)).toEqual({ token: 'cf-secret-123' })
  })

  it('cannot be opened with another user’s key', () => {
    expect(() => open('user_b', seal('user_a', { token: 'x' }))).toThrow()
  })

  it('refuse tampered ciphertext', () => {
    const [iv, tag, body] = seal('user_a', { token: 'x' }).split('.')
    const flipped = Buffer.from(body as string, 'base64')
    flipped[0] = (flipped[0] ?? 0) ^ 1
    expect(() => open('user_a', [iv, tag, flipped.toString('base64')].join('.'))).toThrow()
  })
})
