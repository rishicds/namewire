import type { MetadataRoute } from 'next'
import { POSTS } from '@/features/blog/posts'
import { SITE_URL } from '@/lib/site'

const PAGES: { path: string; priority: number }[] = [
  { path: '', priority: 1 },
  { path: '/connect', priority: 0.9 },
  { path: '/docs', priority: 0.8 },
  { path: '/blogs', priority: 0.6 },
  ...POSTS.map((p) => ({ path: `/blogs/${p.slug}`, priority: 0.7 })),
  { path: '/contact', priority: 0.4 },
  { path: '/privacy', priority: 0.2 },
  { path: '/terms', priority: 0.2 },
  { path: '/design', priority: 0.3 },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return PAGES.map(({ path, priority }) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency: 'weekly',
    priority,
  }))
}
