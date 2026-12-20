import type { DnsRecord } from '@rishicds/namewire-core'

/**
 * What the Connect flow knows about sites and domain companies. Plain data, no I/O.
 * User-facing strings here never say DNS, CNAME, TXT or nameserver.
 */

export type PlatformKind = 'api' | 'builder' | 'server'

export interface Platform {
  id: string
  name: string
  kind: PlatformKind
  /** One line under the name in the grid. */
  blurb: string
  /** Builders: where to find the settings to paste, in order. */
  guide?: string[]
  /** Something the user should know before starting. */
  note?: string
}

export const PLATFORMS = [
  { id: 'vercel', name: 'Vercel', kind: 'api', blurb: 'Connects with one key' },
  { id: 'netlify', name: 'Netlify', kind: 'api', blurb: 'Connects with one key' },
  {
    id: 'lovable',
    name: 'Lovable',
    kind: 'builder',
    blurb: 'Copy and paste, 2 minutes',
    guide: [
      'Open your project in Lovable and go to Settings, then Domains.',
      'Add your domain and choose “Set up manually”.',
      'Copy everything Lovable shows you and paste it below.',
    ],
    note: 'Lovable needs a paid plan for your own domain.',
  },
  {
    id: 'bolt',
    name: 'Bolt',
    kind: 'builder',
    blurb: 'Copy and paste, 2 minutes',
    guide: [
      'Open your project in Bolt and go to Settings, then Domains.',
      'Add your domain.',
      'Copy the settings Bolt shows you and paste them below.',
    ],
    note: 'Bolt will warn you if the domain is already used on another site.',
  },
  {
    id: 'framer',
    name: 'Framer',
    kind: 'builder',
    blurb: 'Copy and paste, 2 minutes',
    guide: [
      'Open your site in Framer and go to Site Settings, then Domains.',
      'Add your domain.',
      'Copy the settings Framer shows you and paste them below.',
    ],
  },
  { id: 'fly', name: 'Fly.io', kind: 'api', blurb: 'Connects with one key' },
  { id: 'server', name: 'A server', kind: 'server', blurb: 'You have its address' },
  {
    id: 'other',
    name: 'Somewhere else',
    kind: 'builder',
    blurb: 'Paste what your host shows',
    guide: [
      'Open your site’s settings where you built or host it, and find “Custom domain”.',
      'Add your domain. It will show you a few settings to copy.',
      'Paste them below, exactly as shown.',
    ],
  },
] as const satisfies readonly Platform[]

export type PlatformId = (typeof PLATFORMS)[number]['id']

export const platformById = (id: string | undefined): Platform | undefined =>
  PLATFORMS.find((p) => p.id === id)

/**
 * Settings a one-click platform would hand back. TODO(v0.2): these come from the target
 * adapter's `requiredRecords()` on the server once the platform account is connected
 * (see lib/connect-service.ts). Until then they are the platforms' documented defaults,
 * shown in the preview only.
 */
export function previewRecords(platformId: string, domain: string): DnsRecord[] {
  const apex = domain.split('.').length === 2
  switch (platformId) {
    case 'vercel':
      return [
        apex
          ? { name: domain, type: 'A', content: '76.76.21.21' }
          : { name: domain, type: 'CNAME', content: 'cname.vercel-dns.com' },
      ]
    case 'netlify':
      return [
        apex
          ? { name: domain, type: 'A', content: '75.2.60.5' }
          : { name: domain, type: 'CNAME', content: 'your-site.netlify.app' },
      ]
    case 'fly':
      // Fly assigns each app its own IP; 203.0.113.10 is a documentation-only example.
      return [
        apex
          ? { name: domain, type: 'A', content: '203.0.113.10' }
          : { name: domain, type: 'CNAME', content: 'your-app.fly.dev' },
      ]
    default:
      return []
  }
}

// ── Where the domain lives ──────────────────────────────────────────────────

/** token: we make the changes with a key the user pastes. manual: we show what to add, then check it. */
export type ConnectMethod = 'token' | 'manual'

export interface DomainCompany {
  id: string
  name: string
  method: ConnectMethod
  /** Matches the registrar name from the registry, or its settings servers. */
  match: RegExp
  /** Guided token: the exact page where the key is made. */
  tokenUrl?: string
  /** Guided token: what to tick on that page. */
  permissions?: string[]
}

export const COMPANIES: readonly DomainCompany[] = [
  // ponytail: Cloudflare by key until namewire's Cloudflare OAuth app is registered (PRD "Connecting accounts").
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    method: 'token',
    match: /cloudflare/i,
    tokenUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    permissions: [
      'Use the “Edit zone DNS” template',
      'Zone resources: include the domain you are connecting',
    ],
  },
  // No plugin for these yet: step by step until there is one.
  { id: 'digitalocean', name: 'DigitalOcean', method: 'manual', match: /digitalocean/i },
  { id: 'vercel', name: 'Vercel', method: 'manual', match: /vercel/i },
  {
    id: 'porkbun',
    name: 'Porkbun',
    method: 'token',
    match: /porkbun/i,
    tokenUrl: 'https://porkbun.com/account/api',
    permissions: [
      'Create a new API key and secret',
      'Turn on “API Access” for this domain (Domain Management)',
    ],
  },
  {
    id: 'spaceship',
    name: 'Spaceship',
    method: 'token',
    match: /spaceship/i,
    tokenUrl: 'https://www.spaceship.com/application/api-manager/',
    permissions: ['Domain settings: read', 'Domain settings: write', 'Copy both the key and the secret'],
  },
  {
    id: 'godaddy',
    name: 'GoDaddy',
    method: 'token',
    match: /godaddy|domaincontrol/i,
    tokenUrl: 'https://developer.godaddy.com/keys',
    permissions: ['Domains: read', 'Domain settings: update', 'Only this domain, if asked'],
  },
  // Namecheap only answers allow-listed IPs, and the web app's servers have no fixed one. The CLI works.
  { id: 'namecheap', name: 'Namecheap', method: 'manual', match: /namecheap|registrar-servers/i },
  {
    id: 'hostinger',
    name: 'Hostinger',
    method: 'token',
    match: /hostinger|dns-parking/i,
    tokenUrl: 'https://hpanel.hostinger.com/profile/api',
    permissions: ['Create a new token', 'Set an expiry you are comfortable with'],
  },
  { id: 'namecom', name: 'Name.com', method: 'manual', match: /name\.com/i },
  { id: 'namesilo', name: 'NameSilo', method: 'manual', match: /namesilo|dnsowl/i },
  { id: 'gandi', name: 'Gandi', method: 'manual', match: /gandi/i },
  { id: 'squarespace', name: 'Squarespace', method: 'manual', match: /squarespace|googledomains/i },
]

export const UNKNOWN_COMPANY: DomainCompany = {
  id: 'manual',
  name: 'your domain company',
  method: 'manual',
  match: /$^/,
}

export const companyById = (id: string | undefined) => COMPANIES.find((c) => c.id === id)

/**
 * Who to connect: the company whose servers hold the domain's settings (that's where
 * changes are made), falling back to where it was bought.
 */
export function detectCompanies(info: { registrar?: string; nameservers: string[] }) {
  const registrar = COMPANIES.find((c) => info.registrar && c.match.test(info.registrar))
  const host = COMPANIES.find((c) => info.nameservers.some((ns) => c.match.test(ns)))
  return { registrar, settings: host ?? registrar ?? UNKNOWN_COMPANY }
}

// ── Buying a domain ─────────────────────────────────────────────────────────

/** Approximate yearly at-cost prices in USD. Registrars change these; always shown as "about". */
export const APPROX_PRICES: Record<string, number> = {
  com: 10,
  net: 12,
  org: 10,
  app: 14,
  dev: 12,
  co: 25,
  io: 50,
  ai: 80,
  xyz: 12,
  site: 25,
  shop: 30,
  me: 18,
}

/** TLDs tried when someone types a bare name like "rishipaul". */
export const SUGGESTED_TLDS = ['com', 'co', 'app', 'shop'] as const

export const priceFor = (domain: string) => APPROX_PRICES[domain.split('.').pop() ?? '']

export const BUY_AT = {
  cloudflare: {
    name: 'Cloudflare',
    url: 'https://dash.cloudflare.com/sign-up',
    why: 'Sells domains at cost with no markup, and includes free, fast settings hosting.',
  },
  porkbun: {
    name: 'Porkbun',
    url: 'https://porkbun.com/',
    why: 'Low prices and a simple dashboard.',
  },
} as const
