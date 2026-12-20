/** Landing-page content, kept apart from layout so copy edits never touch components. Source: the PRD. */

/** live: works today. soon: on the roadmap. guided: no API, so namewire shows the steps instead. */
export type Release = 'live' | 'soon' | 'guided'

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

/** `logo` names an entry in BRAND_LOGOS (features/site/brand-logos.ts). Live entries first. */
export const PROVIDERS: { name: string; release: Release; note: string; logo?: string }[] = [
  { name: 'Cloudflare', release: 'live', note: 'Recommended DNS host', logo: 'Cloudflare' },
  { name: 'AWS Route 53', release: 'live', note: 'Atomic change batches, least-privilege IAM', logo: 'AWS' },
  {
    name: 'Google Cloud DNS',
    release: 'live',
    note: 'Service account, atomic changes',
    logo: 'Google Cloud',
  },
  { name: 'Azure DNS', release: 'live', note: 'Service principal, ETag-safe writes', logo: 'Azure' },
  { name: 'GoDaddy', release: 'live', note: 'Personal access token, per-record writes', logo: 'GoDaddy' },
  { name: 'Namecheap', release: 'live', note: 'Whole-zone writes, merged and verified', logo: 'Namecheap' },
  { name: 'Hostinger', release: 'live', note: 'Per-value writes, never overwrites', logo: 'Hostinger' },
  { name: 'Porkbun', release: 'live', note: 'Per-domain API opt-in, dry-run writes', logo: 'Porkbun' },
  { name: 'Spaceship', release: 'live', note: 'Key and secret, no IP allow-list', logo: 'Spaceship' },
  { name: 'Namify', release: 'live', note: 'Partner API key' },
  { name: 'Name.com', release: 'soon', note: 'Per-record REST' },
  { name: 'NameSilo', release: 'soon', note: 'Per-record API' },
  { name: 'DigitalOcean', release: 'soon', note: 'DNS only' },
  { name: 'Gandi', release: 'soon', note: 'LiveDNS v5' },
  { name: 'IONOS', release: 'soon', note: 'Per-record calls' },
  { name: 'Dynadot', release: 'soon', note: 'Whole-zone writes, merged safely' },
  { name: 'OVHcloud', release: 'soon', note: 'DNS zone API' },
  { name: 'Squarespace', release: 'guided', note: 'No API: guided steps or move DNS' },
]

export const TARGETS: { tier: string; how: string; names: { name: string; release: Release }[] }[] = [
  {
    tier: 'Platforms with a domain API',
    how: 'Attached through the API, fully automatic.',
    names: [
      { name: 'Vercel', release: 'live' },
      { name: 'Netlify', release: 'live' },
      { name: 'Fly.io', release: 'live' },
      { name: 'Render', release: 'live' },
      { name: 'Railway', release: 'live' },
      { name: 'Cloudflare Pages', release: 'soon' },
    ],
  },
  {
    tier: 'Site builders',
    how: 'Paste-records mode: copy what the builder shows, we do the rest.',
    names: [
      { name: 'Lovable', release: 'live' },
      { name: 'Bolt', release: 'live' },
      { name: 'Framer', release: 'live' },
      { name: 'Webflow', release: 'live' },
    ],
  },
  {
    tier: 'Raw servers and cloud',
    how: 'A/AAAA to your IP, with an HTTPS snippet for your server.',
    names: [
      { name: 'VPS / EC2 / Droplet', release: 'live' },
      { name: 'AWS CloudFront and ALB', release: 'soon' },
      { name: 'Azure and GCP load balancers', release: 'soon' },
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
