/** Guides, newest first. Each one lives at /blogs/<slug>. */
export const POSTS = [
  {
    slug: 'godaddy-railway-root-domain',
    title: 'Connect a GoDaddy domain to Railway (root and www)',
    description:
      'Why yourdomain.com won’t point at Railway from GoDaddy, the two fixes that work, and how to do it in one command.',
    date: '2026-12-21',
  },
] as const

export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug)
