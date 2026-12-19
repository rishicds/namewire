import { REPO_URL } from '@namewire/core'

export { REPO_URL }
export const NPM_URL = 'https://www.npmjs.com/package/namewire'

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
