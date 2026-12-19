/** Landing-page content, kept apart from layout so copy edits never touch components. Source: the PRD. */

export type Release = 'v1' | 'v1.1' | 'v1.2' | 'fallback'

export const MARQUEE = [
  'Cloudflare',
  'Vercel',
  'Porkbun',
  'Netlify',
  'Spaceship',
  'Lovable',
  'GoDaddy',
  'Fly.io',
  'Namecheap',
  'Bolt',
  'Hostinger',
  'Render',
  'Name.com',
  'Framer',
  'NameSilo',
  'Railway',
  'DigitalOcean',
  'Route 53',
  'Gandi',
  'Webflow',
]

export const STEPS = [
  {
    title: 'Detect',
    body: 'Finds your deployment from files already in the repo. Fixed rules, never an AI guess. Unsure? It asks.',
    line: '✓ vercel.json → Vercel · project my-app',
  },
  {
    title: 'Discover',
    body: 'Reads what is live right now at your platform, your DNS host and your registrar.',
    line: '◇ cloudflare · rishipaul.com · 14 records, 0 managed',
  },
  {
    title: 'Plan',
    body: 'Lists the exact changes, Terraform-style. Already set up correctly? It adopts with zero changes.',
    line: '+ CNAME app.rishipaul.com → 76a1.vercel-dns-017.com',
  },
  {
    title: 'Apply',
    body: 'Only after you say yes. A snapshot is saved first, so every change can be undone.',
    line: '↳ snapshot saved · applying 1 change',
  },
  {
    title: 'Verify',
    body: 'Asks the domain’s own nameservers, checks CAA, then waits for the certificate and an HTTPS 200.',
    line: '✓ ns1.cloudflare.com answers · ✓ CAA · ✓ HTTPS 200',
  },
] as const

export const PROVIDERS: { name: string; release: Release; note: string }[] = [
  { name: 'Cloudflare', release: 'v1', note: 'Recommended DNS host · OAuth' },
  { name: 'Porkbun', release: 'v1', note: 'Per-domain API opt-in, dry-run writes' },
  { name: 'Spaceship', release: 'v1', note: 'Key + secret, no IP allow-list' },
  { name: 'GoDaddy', release: 'v1.1', note: 'v3 API, scoped tokens' },
  { name: 'Namecheap', release: 'v1.1', note: 'Whole-zone writes, merged safely' },
  { name: 'Hostinger', release: 'v1.1', note: 'Never overwrites the zone' },
  { name: 'Name.com', release: 'v1.1', note: 'Per-record REST' },
  { name: 'NameSilo', release: 'v1.1', note: 'Per-record API' },
  { name: 'DigitalOcean', release: 'v1.1', note: 'DNS only · OAuth' },
  { name: 'Route 53', release: 'v1.2', note: 'Uses your AWS login' },
  { name: 'Gandi', release: 'v1.2', note: 'LiveDNS v5' },
  { name: 'IONOS', release: 'v1.2', note: 'Per-record calls' },
  { name: 'Dynadot', release: 'v1.2', note: 'Whole-zone writes, merged safely' },
  { name: 'Google · Azure · OVH', release: 'v1.2', note: 'Cloud DNS with existing logins' },
  { name: 'Squarespace', release: 'fallback', note: 'No API: guided steps or move DNS' },
]

export const TARGETS: { tier: string; how: string; names: { name: string; release: Release }[] }[] = [
  {
    tier: 'Platforms with a domain API',
    how: 'Attached through the API, fully automatic.',
    names: [
      { name: 'Vercel', release: 'v1' },
      { name: 'Netlify', release: 'v1' },
      { name: 'Fly.io', release: 'v1' },
      { name: 'Render', release: 'v1' },
      { name: 'Railway', release: 'v1' },
      { name: 'Cloudflare Pages', release: 'v1' },
    ],
  },
  {
    tier: 'Site builders',
    how: 'Paste-records mode: copy what the builder shows, we do the rest.',
    names: [
      { name: 'Lovable', release: 'v1' },
      { name: 'Bolt', release: 'v1' },
      { name: 'Framer', release: 'v1.1' },
      { name: 'Webflow', release: 'v1.1' },
    ],
  },
  {
    tier: 'Raw servers & cloud',
    how: 'A/AAAA to your IP, or ALIAS to your load balancer, with an HTTPS snippet.',
    names: [
      { name: 'VPS / EC2 / Droplet', release: 'v1' },
      { name: 'AWS CloudFront & ALB', release: 'v1.2' },
      { name: 'Azure · GCP', release: 'v1.2' },
    ],
  },
]

export const CLI_SNIPPET = `npx namewire login
npx namewire connect
npx namewire status`

export const MCP_SNIPPET = `{
  "mcpServers": {
    "namewire": {
      "command": "npx",
      "args": ["namewire", "mcp"]
    }
  }
}`

export const MCP_TOOLS = [
  { name: 'detect_project', writes: false },
  { name: 'status', writes: false },
  { name: 'plan_connect', writes: false },
  { name: 'check_availability', writes: false },
  { name: 'apply_plan', writes: true },
]
