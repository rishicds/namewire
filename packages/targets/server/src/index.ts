import { type DnsRecord, defineTarget, NamewireError, type Target } from '@rishicds/namewire-core'

const V4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

/** Validate a public IPv4/IPv6 address and return the record that points `domain` at it. */
export function serverRecord(ip: string, domain: string): DnsRecord {
  const value = ip.trim()
  if (V4.test(value)) {
    const [a = 0, b = 0] = value.split('.').map(Number)
    const reserved =
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    if (reserved) throw privateIp(value)
    return { name: domain, type: 'A', content: value }
  }
  const v6 = canonicalV6(value)
  if (!v6) {
    throw new NamewireError('VALIDATION', `${value || 'That'} is not an IP address.`, {
      fix: "Pass the server's public IPv4 or IPv6 address, for example `--ip 203.0.113.10`.",
    })
  }
  // Loopback, unspecified, unique-local fc00::/7, link-local fe80::/10, multicast ff00::/8, IPv4-mapped.
  if (v6 === '::' || v6 === '::1' || /^(f[cd]|fe[89ab]|ff)/.test(v6) || v6.startsWith('::ffff:'))
    throw privateIp(value)
  return { name: domain, type: 'AAAA', content: v6 }
}

/** The URL parser validates IPv6 and compresses it to canonical form; no regex can do both. */
function canonicalV6(value: string): string | undefined {
  if (!value.includes(':')) return undefined
  try {
    return new URL(`http://[${value}]/`).hostname.slice(1, -1)
  } catch {
    return undefined
  }
}

const privateIp = (ip: string) =>
  new NamewireError(
    'VALIDATION',
    `${ip} is a private or reserved address, so nobody on the internet can reach it.`,
    {
      fix: "Use the server's public IP: your cloud dashboard lists it (on AWS, attach an Elastic IP so it doesn't change).",
    },
  )

/** What the CLI prints after connect: HTTPS lives on the box, so give a copy-paste way to get it. */
export function httpsSnippet(domain: string): { caddy: string; certbot: string } {
  return {
    caddy: `${domain} {\n  reverse_proxy localhost:3000\n}`,
    certbot: `sudo certbot --nginx -d ${domain}`,
  }
}

/**
 * Shown in every plan that points a domain at a server. It lives in the plan, not in the
 * login hint: a server needs no key, so login never runs for it.
 */
export const STATIC_IP_WARNING =
  'namewire cannot tell whether an IP is static. Use a reserved/Elastic IP, or the domain breaks on reboot.'

export function createServer(): Target {
  return {
    id: 'server',
    name: 'Server',
    // Caddy and certbot both default to Let's Encrypt.
    certificateIssuers: ['letsencrypt.org'],
    async inspect(ip, domain) {
      return { attached: true, records: [serverRecord(ip, domain)], warnings: [STATIC_IP_WARNING] }
    },
    async attach() {},
    async verify() {
      return { state: 'live' }
    },
  }
}

const PLATFORM_FILES = [
  '.vercel/project.json',
  'vercel.json',
  '.netlify/state.json',
  'netlify.toml',
  'fly.toml',
  'render.yaml',
  'railway.json',
  'railway.toml',
]

export const server = defineTarget({
  id: 'server',
  name: 'Server',
  credentials: [],
  async detect(dir) {
    const { access } = await import('node:fs/promises')
    const { join } = await import('node:path')
    const exists = (f: string) =>
      access(join(dir, f)).then(
        () => true,
        () => false,
      )
    if (!(await exists('Dockerfile'))) return null
    for (const f of PLATFORM_FILES) if (await exists(f)) return null
    return { target: 'server', project: '', confidence: 0.3, reason: 'Dockerfile with no platform config' }
  },
  create: () => createServer(),
})

export default server
