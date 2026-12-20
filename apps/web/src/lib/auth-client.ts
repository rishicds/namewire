'use client'

import { createAuthClient } from '@neon/auth/next'

/** Talks to our own /api/auth proxy, which forwards to Neon Managed Auth. */
export const authClient = createAuthClient()
