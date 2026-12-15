import type { Plan } from '../domain/plan.ts'
import type { LockEntry, Snapshot, Store } from '../ports.ts'

/** Store adapter that keeps everything in memory. Used by tests, and by the web app per request. */
export function memoryStore(): Store & {
  dump(): { locks: LockEntry[]; plans: Plan[]; snapshots: Snapshot[] }
} {
  const locks = new Map<string, LockEntry>()
  const plans = new Map<string, Plan>()
  const snapshots: Snapshot[] = []
  const clone = <T>(v: T): T => structuredClone(v)
  return {
    getLock: async (d) => clone(locks.get(d)),
    listLocks: async () => clone([...locks.values()]),
    putLock: async (e) => void locks.set(e.domain, clone(e)),
    deleteLock: async (d) => void locks.delete(d),
    savePlan: async (p) => void plans.set(p.id, clone(p)),
    getPlan: async (id) => clone(plans.get(id)),
    saveSnapshot: async (s) => void snapshots.unshift(clone(s)),
    listSnapshots: async (zone) => clone(snapshots.filter((s) => s.zone === zone)),
    dump: () => clone({ locks: [...locks.values()], plans: [...plans.values()], snapshots }),
  }
}
