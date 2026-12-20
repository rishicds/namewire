import { REPO_URL } from '@rishicds/namewire-core'

export { REPO_URL }
export const NPM_URL = 'https://www.npmjs.com/package/namewire'
/** The launch story: namewire putting its own site on its own domain. */
export const BLOG_URL = 'https://www.rishipaul.com/blog/namewire-on-its-own-domain'

/** Canonical origin for metadata, sitemap and share images. Set NEXT_PUBLIC_SITE_URL in production. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://namewire.rishipaul.com').replace(
  /\/$/,
  '',
)
export const SITE_NAME = 'namewire'
export const SITE_TITLE = 'namewire: point any domain at any site'
export const SITE_DESCRIPTION =
  'Connect any domain to any website. Every change is shown to you first, and nothing moves until you say yes. A free CLI and an MCP server for AI agents, with a guided web app coming soon.'
export const AUTHOR = { name: 'Rishi Paul', url: 'https://rishipaul.com' }

/**
 * Real star count from the GitHub API, cached for an hour (ISR). `null` when the API
 * fails or rate-limits: the UI then hides the number rather than inventing one.
 */
export async function getStarCount(): Promise<number | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${new URL(REPO_URL).pathname.slice(1)}`, {
      headers: { accept: 'application/vnd.github+json', 'user-agent': 'namewire-web' },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const { stargazers_count } = (await res.json()) as { stargazers_count?: unknown }
    return typeof stargazers_count === 'number' ? stargazers_count : null
  } catch {
    return null
  }
}

export const formatStars = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n)
