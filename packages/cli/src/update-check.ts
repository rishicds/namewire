import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * "namewire X is out." Asks the npm registry at most once a day and answers from the
 * cache, so a run never waits on it except for the daily refresh (≤1.5s).
 */

const DAY = 24 * 60 * 60_000
const LATEST_URL = 'https://registry.npmjs.org/namewire/latest'

/** True when `a` is a higher x.y.z than `b`. Anything unparsable is never newer. */
export function isNewer(a: string, b: string): boolean {
  const parse = (v: string) => /^(\d+)\.(\d+)\.(\d+)/.exec(v)?.slice(1).map(Number)
  const [x, y] = [parse(a), parse(b)]
  if (!x || !y) return false
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return (x[i] as number) > (y[i] as number)
  return false
}

interface Cache {
  checkedAt: number
  latest?: string
}

/** The newer version to tell the user about, if the last check found one. */
export async function checkForUpdate(opts: {
  home: string
  current: string
  now?: Date
  fetch?: typeof fetch
}): Promise<string | undefined> {
  const path = join(opts.home, 'update-check.json')
  const now = (opts.now ?? new Date()).getTime()
  const cache = await readFile(path, 'utf8')
    .then((s) => JSON.parse(s) as Cache)
    .catch(() => undefined)

  if (!cache || now - cache.checkedAt > DAY) {
    try {
      const res = await (opts.fetch ?? fetch)(LATEST_URL, { signal: AbortSignal.timeout(1500) })
      const { version } = (await res.json()) as { version?: string }
      await mkdir(opts.home, { recursive: true })
      await writeFile(path, JSON.stringify({ checkedAt: now, latest: version } satisfies Cache))
    } catch {}
  }
  return cache?.latest && isNewer(cache.latest, opts.current) ? cache.latest : undefined
}
