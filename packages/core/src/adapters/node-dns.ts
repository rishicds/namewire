import { Resolver } from 'node:dns/promises'
import type { CaaRecord, DnsLookup } from '../ports.ts'

const EMPTY = new Set(['ENODATA', 'ENOTFOUND', 'NXDOMAIN', 'ESERVFAIL', 'ETIMEOUT', 'ECONNREFUSED'])

/** DnsLookup adapter on Node's resolver. `query` with servers asks those nameservers directly. */
export function nodeDns(): DnsLookup {
  const resolver = (servers?: readonly string[]) => {
    const r = new Resolver({ timeout: 4000, tries: 2 })
    if (servers?.length) r.setServers([...servers])
    return r
  }
  const orEmpty = async <T>(p: Promise<T[]>): Promise<T[]> =>
    p.catch((e: NodeJS.ErrnoException) => {
      if (e.code && EMPTY.has(e.code)) return []
      throw e
    })

  return {
    async authoritativeServers(zone) {
      const r = resolver()
      const hosts = await orEmpty(r.resolveNs(zone))
      const ips = await Promise.all(hosts.map((h) => orEmpty(r.resolve4(h))))
      return ips.flat()
    },
    async query(name, type, servers) {
      const r = resolver(servers)
      switch (type) {
        case 'A':
        case 'ALIAS':
          return orEmpty(r.resolve4(name))
        case 'AAAA':
          return orEmpty(r.resolve6(name))
        case 'CNAME':
          return orEmpty(r.resolveCname(name))
        case 'TXT':
          return (await orEmpty(r.resolveTxt(name))).map((chunks) => chunks.join(''))
        case 'MX':
          return (await orEmpty(r.resolveMx(name))).map((m) => m.exchange)
        case 'NS':
          return orEmpty(r.resolveNs(name))
        case 'CAA':
          return (await orEmpty(r.resolveCaa(name))).map((c) => JSON.stringify(c))
        case 'SRV':
          return (await orEmpty(r.resolveSrv(name))).map((s) => s.name)
      }
    },
    async caa(name) {
      const rows = await orEmpty(resolver().resolveCaa(name))
      return rows.flatMap((row): CaaRecord[] => {
        const { critical: _, ...rest } = row as unknown as Record<string, string | number>
        return Object.entries(rest).map(([tag, value]) => ({ tag, value: String(value) }))
      })
    },
  }
}
