import 'server-only'
import { createNeonAuth } from '@neon/auth/next/server'

/** Neon Managed Auth (Better Auth): Google and email one-time codes, users stored in neon_auth. */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL ?? 'http://localhost/unset',
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET ?? 'unset-unset-unset-unset-unset-unset' },
})

/** The signed-in user's id, or a 401 Response to return as-is. Every data route starts here. */
export async function requireUser(): Promise<string | Response> {
  const { data: session } = await auth.getSession()
  const id = session?.user?.id
  return id ?? Response.json({ error: 'Sign in to continue.' }, { status: 401 })
}
