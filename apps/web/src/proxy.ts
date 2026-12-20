import { auth } from '@/lib/server/auth'

/** Only the web app's own pages need a session; the site, docs and APIs check for themselves. */
export default auth.middleware({ loginUrl: '/auth/sign-in' })

export const config = { matcher: ['/connect', '/connections'] }
