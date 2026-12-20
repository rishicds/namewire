import 'server-only'
import { neon } from '@neondatabase/serverless'
import type { Credentials, LockEntry, Plan, Snapshot, Store } from '@rishicds/namewire-core'
import { open, seal } from './crypto'

/** Neon over HTTP: one query per request, nothing to pool on serverless. */
export const sql = neon(process.env.DATABASE_URL ?? 'postgresql://unset@localhost/unset')

// ── Linked accounts ───────────────────────────────────────────────────────────

export async function listConnections(userId: string) {
  const rows = await sql`select plugin_id, secret, created_at from connections where user_id = ${userId}`
  return rows.map((r) => ({
    pluginId: r.plugin_id as string,
    createdAt: new Date(r.created_at).toISOString(),
    credentials: () => open(userId, r.secret as string),
  }))
}

export async function saveConnection(userId: string, pluginId: string, creds: Credentials) {
  const secret = seal(userId, creds)
  await sql`insert into connections (user_id, plugin_id, secret) values (${userId}, ${pluginId}, ${secret})
            on conflict (user_id, plugin_id) do update set secret = excluded.secret, created_at = now()`
}

export async function deleteConnection(userId: string, pluginId: string) {
  await sql`delete from connections where user_id = ${userId} and plugin_id = ${pluginId}`
}

// ── The kit's Store, scoped to one user ───────────────────────────────────────

export function pgStore(userId: string): Store {
  return {
    async getLock(domain) {
      const [r] = await sql`select body from locks where user_id = ${userId} and domain = ${domain}`
      return r?.body as LockEntry | undefined
    },
    async listLocks() {
      const rows = await sql`select body from locks where user_id = ${userId} order by domain`
      return rows.map((r) => r.body as LockEntry)
    },
    async putLock(e) {
      await sql`insert into locks (user_id, domain, body) values (${userId}, ${e.domain}, ${JSON.stringify(e)})
                on conflict (user_id, domain) do update set body = excluded.body`
    },
    async deleteLock(domain) {
      await sql`delete from locks where user_id = ${userId} and domain = ${domain}`
    },
    async savePlan(p) {
      await sql`insert into plans (user_id, id, body) values (${userId}, ${p.id}, ${JSON.stringify(p)})
                on conflict (user_id, id) do update set body = excluded.body`
    },
    async getPlan(id) {
      const [r] = await sql`select body from plans where user_id = ${userId} and id = ${id}`
      return r?.body as Plan | undefined
    },
    async saveSnapshot(s) {
      await sql`insert into snapshots (user_id, id, zone, body, taken_at)
                values (${userId}, ${s.id}, ${s.zone}, ${JSON.stringify(s)}, ${s.takenAt})`
    },
    async listSnapshots(zone) {
      const rows = await sql`select body from snapshots where user_id = ${userId} and zone = ${zone}
                             order by taken_at desc`
      return rows.map((r) => r.body as Snapshot)
    },
  }
}

// ── Anonymous connect tally ───────────────────────────────────────────────────

export async function bumpCount(via: string) {
  await sql`insert into connect_counts (via, n) values (${via}, 1)
            on conflict (via) do update set n = connect_counts.n + 1`
}

export async function readCounts(): Promise<Record<string, number>> {
  const rows = await sql`select via, n from connect_counts`
  return Object.fromEntries(rows.map((r) => [r.via as string, Number(r.n)]))
}
