import { REPO_URL } from '@rishicds/namewire-core'

export { REPO_URL }
export const NPM_URL = 'https://www.npmjs.com/package/namewire'
/** The engine every surface (CLI, MCP server, web app) installs, so its downloads are the widest count. */
export const CORE_PACKAGE = '@rishicds/namewire-core'
export const CORE_NPM_URL = `https://www.npmjs.com/package/${CORE_PACKAGE}`
/** What the download number means, for its tooltip: downloads, not people. */
export const DOWNLOADS_NOTE =
  'npm downloads of the namewire engine since launch. Every install, CI run and mirror counts, so this is not a count of users.'
/** The launch story: namewire putting its own site on its own domain. */
export const BLOG_URL = 'https://www.rishipaul.com/blog/namewire-on-its-own-domain'

/** Canonical origin for metadata, sitemap and share images. Set NEXT_PUBLIC_SITE_URL in production. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://namewire.rishipaul.com').replace(
  /\/$/,
  '',
)
export const SITE_NAME = 'namewire'
export const SITE_TITLE = 'namewire: connect any domain to any website'
export const SITE_DESCRIPTION =
  'Connect a domain to your website from the CLI or your AI coding agent. Preview the DNS changes, approve them, and namewire verifies the result. Free and open source.'
export const AUTHOR = { name: 'Rishi Paul', url: 'https://rishipaul.com' }

/** Where people reach the project. Public questions and bugs go to issues; security reports stay private. */
export const CONTACT = {
  issues: `${REPO_URL}/issues/new/choose`,
  discussions: `${REPO_URL}/discussions`,
  security: `${REPO_URL}/security/advisories/new`,
  maintainer: AUTHOR.url,
}
/** Last change to the privacy policy or terms. Bump it with any edit to either page. */
export const LEGAL_UPDATED = '2026-12-20'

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

/**
 * Every npm download of the engine package since it was first published, cached for an hour. npm counts
 * mirrors and scanners too, and updates once a day. `null` when the API fails.
 */
export async function getDownloadCount(now = new Date()): Promise<number | null> {
  try {
    const range = `2026-12-01:${now.toISOString().slice(0, 10)}`
    const res = await fetch(`https://api.npmjs.org/downloads/point/${range}/${CORE_PACKAGE}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const { downloads } = (await res.json()) as { downloads?: unknown }
    return typeof downloads === 'number' ? downloads : null
  } catch {
    return null
  }
}

export const formatStars = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n)
