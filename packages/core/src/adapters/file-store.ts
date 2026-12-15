import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Plan } from '../domain/plan.ts'
import type { LockEntry, Snapshot, Store } from '../ports.ts'

export interface FileStoreOptions {
  /** `domainkit.lock` in the project folder. Committed or not, the user's choice. */
  lockPath?: string
  /** Machine-wide state: saved plans and snapshots. Defaults to `$DOMAINKIT_HOME` or `~/.domainkit`. */
  home?: string
}

interface LockFile {
  version: 1
  domains: Record<string, LockEntry>
}

export const domainkitHome = () => process.env.DOMAINKIT_HOME ?? join(homedir(), '.domainkit')

/**
 * Store adapter for the CLI and MCP server:
 *   ./domainkit.lock                         records domainkit manages (like Terraform state)
 *   ~/.domainkit/plans/<id>.json             plans waiting for a yes (MCP applies by ID)
 *   ~/.domainkit/snapshots/<zone>/<id>.json  the whole zone, before every apply
 */
export function fileStore(opts: FileStoreOptions = {}): Store {
  const lockPath = opts.lockPath ?? join(process.cwd(), 'domainkit.lock')
  const home = opts.home ?? domainkitHome()

  const readLock = async (): Promise<LockFile> =>
    (await readJson<LockFile>(lockPath)) ?? { version: 1, domains: {} }
  const writeLock = (lock: LockFile) => writeJson(lockPath, sortKeys(lock))

  return {
    getLock: async (domain) => (await readLock()).domains[domain],
    listLocks: async () => Object.values((await readLock()).domains),
    putLock: async (entry) => {
      const lock = await readLock()
      lock.domains[entry.domain] = entry
      await writeLock(lock)
    },
    deleteLock: async (domain) => {
      const lock = await readLock()
      delete lock.domains[domain]
      await writeLock(lock)
    },
    savePlan: (plan) => writeJson(join(home, 'plans', `${plan.id}.json`), plan),
    getPlan: (id) =>
      /^plan_[a-z0-9]+$/.test(id)
        ? readJson<Plan>(join(home, 'plans', `${id}.json`))
        : Promise.resolve(undefined),
    saveSnapshot: (s) => writeJson(join(home, 'snapshots', safe(s.zone), `${s.id}.json`), s),
    listSnapshots: async (zone) => {
      const dir = join(home, 'snapshots', safe(zone))
      const files = await readdir(dir).catch(() => [] as string[])
      const all = await Promise.all(
        files.filter((f) => f.endsWith('.json')).map((f) => readJson<Snapshot>(join(dir, f))),
      )
      return all.filter((s): s is Snapshot => !!s).sort((a, b) => b.takenAt.localeCompare(a.takenAt))
    },
  }
}

const safe = (zone: string) => zone.replace(/[^a-z0-9.-]/gi, '_')

async function readJson<T>(path: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw e
  }
}

/** Write to a temp file and rename, so a crash never leaves half a lockfile. */
async function writeJson(path: string, value: unknown) {
  await mkdir(dirname(path), { recursive: true })
  const tmp = `${path}.${process.pid}.tmp`
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`)
  await rename(tmp, path)
}

/** Stable key order keeps lockfile diffs small when it is committed. */
const sortKeys = (lock: LockFile): LockFile => ({
  version: 1,
  domains: Object.fromEntries(Object.entries(lock.domains).sort(([a], [b]) => a.localeCompare(b))),
})
