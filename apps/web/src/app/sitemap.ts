import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

const PAGES: { path: string; priority: number }[] = [
  { path: '', priority: 1 },
  { path: '/connect', priority: 0.9 },
  { path: '/docs', priority: 0.8 },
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
