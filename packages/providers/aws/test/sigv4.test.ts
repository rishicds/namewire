import { describe, expect, it } from 'vitest'
import { canonicalQuery, signV4, uriEncode } from '../src/sigv4.ts'

// Official AWS SigV4 test suite (awslabs/aws-c-auth tests/aws-signing-test-suite/v4).
const credentials = {
  accessKeyId: 'AKIDEXAMPLE',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY',
}
const vector = {
  region: 'us-east-1',
  service: 'service',
  date: new Date('2015-08-30T12:36:00Z'),
  credentials,
}
const auth = (signedHeaders: string, signature: string) =>
  `AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=${signedHeaders}, Signature=${signature}`

describe('SigV4', () => {
  it('signs get-vanilla', async () => {
    const headers = await signV4({ ...vector, method: 'GET', url: new URL('https://example.amazonaws.com/') })
    expect(headers['x-amz-date']).toBe('20150830T123600Z')
    expect(headers.authorization).toBe(
      auth('host;x-amz-date', '5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31'),
    )
  })

  it('signs get-vanilla-query-order-key-case (query sorted before signing)', async () => {
    const url = new URL('https://example.amazonaws.com/?Param2=value2&Param1=value1')
    const headers = await signV4({ ...vector, method: 'GET', url })
    expect(headers.authorization).toBe(
      auth('host;x-amz-date', 'b97d918cfa904a5beff61c982a1b6f458b799221646efd99d3219ec94cdf2500'),
    )
  })

  it('signs post-sts-header-before (session token is a signed header)', async () => {
    const sessionToken =
      'AQoDYXdzEPT//////////wEXAMPLEtc764bNrC9SAPBSM22wDOk4x4HIZ8j4FZTwdQWLWsKWHGBuFqwAeMicRXmxfpSPfIeoIYRqTflfKD8YUuwthAx7mSEI/qkPpKPi/kMcGdQrmGdeehM4IC1NtBmUpp2wUE8phUZampKsburEDy0KPkyQDYwT7WZ0wq5VSXDvp75YU9HFvlRd8Tx6q6fE8YQcHNVXAkiY9q6d+xo0rKwT38xVqr7ZD0u0iPPkUL64lIZbqBAz+scqKmlzm8FDrypNC9Yjc8fPOLn9FX9KSYvKTr4rvx3iSIlTJabIQwj2ICCR/oLxBA=='
    const headers = await signV4({
      ...vector,
      credentials: { ...credentials, sessionToken },
      method: 'POST',
      url: new URL('https://example.amazonaws.com/'),
    })
    expect(headers['x-amz-security-token']).toBe(sessionToken)
    expect(headers.authorization).toBe(
      auth(
        'host;x-amz-date;x-amz-security-token',
        '85d96828115b5dc0cfc3bd16ad9e210dd772bbebba041836c64533a82be05ead',
      ),
    )
  })

  it('encodes per RFC 3986 and sorts the query', () => {
    expect(uriEncode("a b*'~/\\")).toBe('a%20b%2A%27~%2F%5C')
    expect(
      canonicalQuery([
        ['name', '\\052.rishipaul.com.'],
        ['maxitems', '300'],
      ]),
    ).toBe('maxitems=300&name=%5C052.rishipaul.com.')
  })
})
