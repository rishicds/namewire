import type { ErrorCode } from '@rishicds/namewire-core'

/**
 * Reference data for /docs. Every flag, default, env var and tool here is copied from the
 * source (packages/cli/src, packages/mcp/src, each plugin's index.ts). Change them together.
 */

export interface TocItem {
  id: string
  label: string
  children?: TocItem[]
}

export interface Arg {
  name: string
  type: string
  default: string
  description: string
}

export interface Command {
  name: string
  purpose: string
  usage: string
  args: Arg[]
  examples: { code: string; caption: string }[]
  changes: string
  never: string
  notes: string[]
}

const yes: Arg = {
  name: '-y, --yes',
  type: 'boolean',
  default: 'false',
  description: 'Apply without asking. The plan is still printed.',
}
const dryRun: Arg = {
  name: '--dry-run',
  type: 'boolean',
  default: 'false',
  description: 'Only show the plan. Exit code 2 if it has changes.',
}
const json: Arg = {
  name: '--json',
  type: 'boolean',
  default: 'false',
  description: 'Machine-readable output on stdout. Turns off every prompt.',
}

/** Flags `connect` and `move` share (`planArgs` in packages/cli/src/commands/connect.ts). */
const planFlags: Arg[] = [
  {
    name: '--project',
    type: 'string',
    default: 'detected from the repo',
    description:
      'Project, app or site on the target. If it can’t be detected you are asked; in scripts the folder name is used.',
  },
  {
    name: '--ip',
    type: 'string',
    default: 'asked',
    description: 'The server’s public IPv4 or IPv6 address, for the server target.',
  },
  {
    name: '--provider',
    type: 'string',
    default: 'every connected account',
    description:
      'Use this DNS provider (cloudflare, porkbun, spaceship, godaddy, namecheap, hostinger, namify, aws, gcp, azure) instead of searching every connected account.',
  },
  yes,
  dryRun,
  json,
]

/** In `bin.ts` order. */
export const COMMANDS: Command[] = [
  {
    name: 'connect',
    purpose: 'Detect your deployment, pick a domain, show the plan, apply it and wait until it is live.',
    usage: 'namewire connect [domain] [flags]',
    args: [
      {
        name: 'domain, --domain',
        type: 'string',
        default: 'domains.config.ts, then <project>.<base>',
        description:
          'Domain to connect, e.g. app.rishipaul.com. Pass it as the first argument or with --domain. Asked for when missing.',
      },
      {
        name: '--target',
        type: 'string',
        default: 'domains.config.ts, then detected',
        description: 'Where the site runs: vercel, netlify, fly, render, railway, server.',
      },
      planFlags[0] as Arg,
      planFlags[1] as Arg,
      {
        name: '--records',
        type: 'path',
        default: 'none',
        description:
          'File with the records a site builder showed you (paste-records mode). Use - to read them from stdin.',
      },
      ...planFlags.slice(2),
    ],
    examples: [
      { code: 'namewire connect', caption: 'Interactive: detect, suggest a domain, show the plan, ask.' },
      {
        code: 'namewire connect app.rishipaul.com --target vercel --project my-app --yes --json',
        caption: 'Scripted: no prompts, JSON result on stdout.',
      },
      {
        code: 'namewire connect api.rishipaul.com --target server --ip 203.0.113.10',
        caption: 'A VPS or cloud server. Prints a Caddy or certbot snippet for HTTPS afterwards.',
      },
      {
        code: 'namewire connect rishipaul.com --records records.txt',
        caption: 'Lovable, Bolt, Framer or Webflow: paste the records the builder shows into a file.',
      },
    ],
    changes:
      'Attaches the domain to your project on the target (when it isn’t already), writes the records in the plan at your DNS provider, saves a snapshot first, then updates namewire.lock and domains.config.ts.',
    never:
      'Records outside the plan: other names, mail, TXT records you added. A pointing record namewire didn’t create at the connected name is only replaced as a takeover, flagged in the plan. A domain attached to another project on the target is never taken over.',
    notes: [
      'Already set up correctly? The plan has zero changes, needs no yes, and only records the domain in namewire.lock (adopt).',
      'Some platforms only reveal an ownership record after the domain is attached. connect then shows a short second plan and asks again.',
      'After applying it waits up to five minutes for DNS, the certificate and HTTPS, then prints the live URL.',
      'Missing a key? In a terminal it walks you through login on the spot. In scripts it stops and names the environment variables to set.',
      'With --records, --target and --project are ignored and nothing is attached on a platform.',
    ],
  },
  {
    name: 'login',
    purpose: 'Add and test keys for registrars, DNS hosts and platforms. Keys go to your OS keychain.',
    usage: 'namewire login [service] [flags]',
    args: [
      {
        name: 'service',
        type: 'positional',
        default: 'asked',
        description:
          'cloudflare, porkbun, spaceship, godaddy, namecheap, hostinger, namify, aws, gcp, azure, vercel, netlify, fly, render, railway, or a plugin’s id.',
      },
      {
        name: '--env',
        type: 'boolean',
        default: 'false',
        description: 'Store the key in ./.env instead of the OS keychain.',
      },
      {
        name: '--remove',
        type: 'boolean',
        default: 'false',
        description: 'Forget the stored key for this service.',
      },
      json,
    ],
    examples: [
      { code: 'namewire login', caption: 'Pick from a list; connected accounts are marked.' },
      {
        code: 'namewire login cloudflare',
        caption: 'Opens the token page and lists the permissions to tick.',
      },
      { code: 'namewire login vercel --remove', caption: 'Forget the Vercel key in the keychain.' },
    ],
    changes:
      'Saves the key in the OS keychain (service “namewire”, one entry per service), or appends it to ./.env with --env. DNS provider keys are tested on the spot by listing the domains they can manage; platform keys are checked the first time they are used.',
    never: 'Keys are only ever sent to the service they belong to.',
    notes: [
      'Environment variables win over the keychain, so scripts and CI can skip login entirely. See Configuration.',
      'Every command loads ./.env from the folder it runs in, so keys saved with --env work on the next run. A variable already set in the environment wins over the same one in .env.',
      '--remove only clears the keychain entry. Environment variables and .env lines stay.',
      'Needs a terminal. Without one it stops and names the environment variables to set instead.',
      'The server target needs no key.',
    ],
  },
  {
    name: 'status',
    purpose: 'Is it connected, is HTTPS valid, has anything drifted, when does the domain expire.',
    usage: 'namewire status [domain] [--json]',
    args: [
      {
        name: 'domain',
        type: 'positional',
        default: 'every domain in namewire.lock',
        description: 'Check one domain only.',
      },
      json,
    ],
    examples: [
      { code: 'namewire status', caption: 'Every domain this project folder manages.' },
      { code: 'namewire status app.rishipaul.com --json', caption: 'One domain, as JSON.' },
    ],
    changes: 'Nothing. Read-only.',
    never: 'It never puts drifted records back. Run connect for that: it shows a plan first.',
    notes: [
      'DNS is asked of the zone’s own nameservers, not a cached resolver.',
      'Exit code 2 when any managed record drifted, so CI can alert on it.',
      'Expiry comes from the domain registry (RDAP).',
    ],
  },
  {
    name: 'set-base',
    purpose: 'Set a default domain: new projects are offered <project>.<domain>.',
    usage: 'namewire set-base [domain] [--json]',
    args: [
      {
        name: 'domain',
        type: 'positional',
        default: 'shows the current one',
        description: 'A bare domain like rishipaul.com.',
      },
      json,
    ],
    examples: [
      {
        code: 'namewire set-base rishipaul.com',
        caption: 'A project called my-app is offered my-app.rishipaul.com.',
      },
      { code: 'namewire set-base', caption: 'Show the current base domain.' },
    ],
    changes: 'Writes base to config.json in ~/.namewire (or $NAMEWIRE_HOME).',
    never: 'No DNS changes.',
    notes: [
      'The project name is lower-cased and anything but letters, digits and hyphens becomes a hyphen.',
      'In scripts, connect uses this suggestion when no domain is given.',
    ],
  },
  {
    name: 'move',
    purpose: 'Move a domain to a new deploy target: attach it there first, then switch DNS.',
    usage: 'namewire move --to <target> [--domain <domain>] [flags]',
    args: [
      {
        name: '--to',
        type: 'string',
        default: 'required',
        description:
          'New target: vercel, netlify, fly, render, railway, server. It takes the place of --target.',
      },
      {
        name: '--domain',
        type: 'string',
        default: 'domains.config.ts',
        description: 'Domain to move. move takes it as a flag, not as an argument.',
      },
      ...planFlags,
    ],
    examples: [
      { code: 'namewire move --to fly', caption: 'Move this project’s domain to the app in fly.toml.' },
      {
        code: 'namewire move --domain app.rishipaul.com --to server --ip 203.0.113.10',
        caption: 'Move to your own server.',
      },
      { code: 'namewire move --to netlify --project my-site --dry-run', caption: 'Preview the plan only.' },
    ],
    changes:
      'One plan: attach on the new target, update the managed records to point there, then detach the domain from the old project once the new site is live. Saves a snapshot first and updates domains.config.ts.',
    never:
      'The old project keeps the domain until the new site answers over HTTPS. If it isn’t live in time, or the old platform refuses, DNS stays switched and namewire tells you to remove it there by hand. A server has nothing to detach.',
    notes: [
      'The plan shows the detach step as its own line, e.g. “↘ detach app.rishipaul.com from my-app on Vercel”.',
      'There is no TTL-lowering step yet: resolvers that cached the old answer can send visitors to the old site until it expires.',
    ],
  },
  {
    name: 'disconnect',
    purpose: 'Remove only the records namewire created.',
    usage: 'namewire disconnect [domain] [flags]',
    args: [
      {
        name: 'domain',
        type: 'positional',
        default: 'domains.config.ts',
        description: 'Domain to disconnect.',
      },
      yes,
      { ...dryRun, description: 'Only show the plan.' },
      json,
    ],
    examples: [
      { code: 'namewire disconnect app.rishipaul.com', caption: 'Shows what goes, then asks.' },
      { code: 'namewire disconnect app.rishipaul.com --dry-run', caption: 'Preview only.' },
    ],
    changes:
      'Deletes the domain’s managed records that are still exactly as namewire wrote them, saves a snapshot first, removes the domain from namewire.lock, then detaches it from the project on Vercel, Netlify, Fly, Render or Railway. The detach is a line in the plan, so it only happens after your yes.',
    never:
      'Records namewire didn’t create, and managed records you edited by hand. If the platform refuses to detach, the DNS change still stands and namewire prints how to remove it there.',
    notes: [
      'Undo puts the records back. Run namewire connect again to re-attach the domain on the platform.',
    ],
  },
  {
    name: 'undo',
    purpose: 'Put a domain back the way it was before the last apply, from its snapshot.',
    usage: 'namewire undo [domain] [--snapshot <id>] [flags]',
    args: [
      {
        name: 'domain',
        type: 'positional',
        default: 'domains.config.ts',
        description: 'Domain to restore.',
      },
      {
        name: '--snapshot',
        type: 'string',
        default: 'the newest',
        description: 'A specific snapshot ID.',
      },
      yes,
      { ...dryRun, description: 'Only show the plan.' },
      json,
    ],
    examples: [
      { code: 'namewire undo app.rishipaul.com', caption: 'Restore from the newest snapshot.' },
      {
        code: 'namewire undo app.rishipaul.com --snapshot 2026-12-20T10-15-30-123Z',
        caption: 'Restore a specific snapshot.',
      },
    ],
    changes:
      'A restore plan for the domain and its subdomains, through the same show-then-yes flow. It doesn’t wait for HTTPS afterwards.',
    never: 'Names outside the domain. It does not detach anything on the platform.',
    notes: [
      'Undo is an apply too, so it takes its own snapshot: running it again flips back.',
      'Snapshot IDs are the file names in ~/.namewire/snapshots/<zone>/.',
    ],
  },
  {
    name: 'doctor',
    purpose: 'Check every key, API opt-in, IP allow-list and rate limit, with a fix for each problem.',
    usage: 'namewire doctor [--json]',
    args: [json],
    examples: [
      { code: 'namewire doctor', caption: 'One line per account, with a fix under each problem.' },
      { code: 'namewire doctor --json', caption: 'For CI.' },
    ],
    changes: 'Nothing. Read-only.',
    never: 'It doesn’t test platform keys; those show as connected or not.',
    notes: [
      'Each DNS provider key is tested by listing its domains.',
      'Exit code 1 when any provider check fails.',
    ],
  },
  {
    name: 'mcp',
    purpose: 'Run the MCP server on stdio, for AI agents such as Claude Code and Cursor.',
    usage: 'namewire mcp',
    args: [],
    examples: [{ code: 'npx namewire mcp', caption: 'Usually started by your MCP client, not by hand.' }],
    changes: 'Only what an agent applies by plan ID after you said yes. See MCP server.',
    never: 'Nameservers, transfers, migrations and registration are never offered to agents.',
    notes: [
      'stdout belongs to the protocol; the ready line goes to stderr.',
      'It works in the folder it starts in: that folder’s namewire.lock and project files.',
    ],
  },
]

export const EXIT_CODES = [
  ['0', 'Done.'],
  ['1', 'Error (the message and fix are printed), or doctor found a problem.'],
  ['2', 'The plan has changes (with --dry-run), or status found drift.'],
  ['130', 'Cancelled with Ctrl-C. Nothing was changed.'],
] as const

/**
 * One entry per plugin. The Providers and targets section, its sidebar links and the counts in
 * its intro all come from this array: append an entry to document a new plugin.
 */
export interface PluginDoc {
  /** Service id, as in `namewire login <id>`. */
  id: string
  name: string
  kind: 'provider' | 'target'
  /** One sentence: what namewire does with it. */
  what: string
  /** Where the key is created. Omit when no key is needed. */
  tokenUrl?: string
  /** The narrowest permissions to tick, as `namewire login` lists them. */
  scopes: string[]
  /** Each key field and the environment variable that can supply it. */
  credentials: { label: string; env: string; optional?: boolean }[]
  /** Ordered setup steps. A step with `code` shows it in a copyable block under the text. */
  setup: SetupStep[]
  capabilities: string[]
  caveats: string[]
}

/** `terminal` blocks get a `$` prompt on every line, so keep one command per line. */
export type SetupStep = string | { text: string; code: string; label: 'terminal' | 'json' }

export const PLUGINS: PluginDoc[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    kind: 'provider',
    what: 'DNS host. Every change in a plan is written as one batch that Cloudflare runs in a single transaction.',
    tokenUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    scopes: ['Zone → Zone → Read', 'Zone → DNS → Edit'],
    credentials: [{ label: 'API token', env: 'CLOUDFLARE_API_TOKEN' }],
    setup: [
      'Open the API tokens page and choose Create Token, then Create Custom Token.',
      'Permissions: Zone → Zone → Read and Zone → DNS → Edit. Nothing else.',
      'Zone Resources: Include → Specific zone, for each domain namewire should manage.',
      'Run namewire login cloudflare and paste the token, or set CLOUDFLARE_API_TOKEN.',
    ],
    capabilities: [
      'Points the root domain at any platform (Cloudflare flattens a CNAME at the root).',
      'Lowest TTL 60 seconds.',
      'Domain availability checks, if the token also has Account → Registrar Domains → Read.',
    ],
    caveats: [
      'The proxy setting (orange cloud) is kept as you set it.',
      'Record types namewire doesn’t model (HTTPS, SVCB, TLSA…) are left alone.',
    ],
  },
  {
    id: 'porkbun',
    name: 'Porkbun',
    kind: 'provider',
    what: 'Registrar and DNS host. Every planned change is rehearsed with Porkbun’s dry run before you say yes.',
    tokenUrl: 'https://porkbun.com/account/api',
    scopes: ['Limit the key to the domains namewire should manage'],
    credentials: [
      { label: 'API key', env: 'PORKBUN_API_KEY' },
      { label: 'Secret API key', env: 'PORKBUN_SECRET_API_KEY' },
    ],
    setup: [
      'Open the API page and create a key. Copy both the API key and the secret key; the secret is shown once.',
      'If offered, limit the key to the domains namewire should manage, and to your IP if it is static.',
      'Opt each domain in: Domain Management → Details on the domain → API Access on. Or turn on “Opt In All Domains”.',
      'Run namewire login porkbun, or set PORKBUN_API_KEY and PORKBUN_SECRET_API_KEY.',
    ],
    capabilities: [
      'Validate-only rehearsal of every change while planning.',
      'Root domain: an ALIAS record is written where a CNAME can’t go.',
    ],
    caveats: [
      'A domain that isn’t opted in fails with API_ACCESS_DISABLED, even for reads.',
      'Lowest TTL 600 seconds; lower values are raised and the plan says so.',
      'Changes are rehearsed one at a time, so swapping an A for a CNAME at one name can be refused by the rehearsal.',
      'Records only take effect while the domain uses Porkbun’s nameservers.',
    ],
  },
  {
    id: 'spaceship',
    name: 'Spaceship',
    kind: 'provider',
    what: 'Registrar and DNS host. Writes a plan in at most two calls: one delete, one add.',
    tokenUrl: 'https://www.spaceship.com/application/api-manager/',
    scopes: ['dnsrecords:read', 'dnsrecords:write', 'domains:read'],
    credentials: [
      { label: 'API key', env: 'SPACESHIP_API_KEY' },
      { label: 'API secret', env: 'SPACESHIP_API_SECRET' },
    ],
    setup: [
      'Open the API Manager and click New API key.',
      'Tick exactly these scopes: dnsrecords:read, dnsrecords:write and domains:read.',
      'Copy the key and the secret.',
      'Run namewire login spaceship, or set SPACESHIP_API_KEY and SPACESHIP_API_SECRET.',
    ],
    capabilities: [
      'Root domain: an ALIAS record is written where a CNAME can’t go.',
      'Spaceship’s own conflict checker stays on: namewire never sends force: true.',
    ],
    caveats: [
      'TTLs are kept between 60 and 3600 seconds.',
      'Records have no IDs: changing a value deletes the old record and adds the new one.',
      'Records Spaceship adds for its own products likely can’t be deleted through the API.',
    ],
  },
  {
    id: 'godaddy',
    name: 'GoDaddy',
    kind: 'provider',
    what: 'Registrar and DNS host. Uses GoDaddy’s v3 API, which gives every record its own ID, so namewire changes one record at a time and never touches the others at the same name.',
    tokenUrl: 'https://developer.godaddy.com/personal-access-token',
    scopes: ['domains.domain:read', 'domains.dns:update'],
    credentials: [
      { label: 'Personal Access Token', env: 'GODADDY_PAT' },
      { label: 'Environment ("ote" for the GoDaddy test API)', env: 'GODADDY_ENVIRONMENT', optional: true },
    ],
    setup: [
      'Check the account qualifies: GoDaddy only lets the API manage DNS for accounts that hold at least one domain or are on a plan that grants management access. Other accounts are refused with API_ACCESS_DISABLED.',
      'Sign in to the token page with the GoDaddy account that owns the domain, and click Generate Token.',
      'Tick domains.domain:read and domains.dns:update (or the whole “Domains & DNS” bundle). Pick an expiry; namewire asks again when it runs out.',
      'Copy the token. GoDaddy shows it once.',
      'Run namewire login godaddy, or set GODADDY_PAT. For GoDaddy’s test environment (OTE), also set GODADDY_ENVIRONMENT=ote.',
    ],
    capabilities: [
      'Creates, replaces and deletes one record at a time by its ID, so a second TXT or a second A at the same name is never touched.',
      'Checks the domain uses GoDaddy’s nameservers before planning.',
      'Lowest TTL 600 seconds: GoDaddy accepts 600 to 86400, and namewire keeps TTLs in that range.',
    ],
    caveats: [
      'Records only take effect while the domain uses GoDaddy’s nameservers (*.domaincontrol.com). If it points elsewhere, namewire stops and names the nameservers in use: connect that provider instead.',
      'No ALIAS record and no CNAME flattening. Point the root with A records, or connect www and use GoDaddy’s domain forwarding for the root.',
      'Classic API keys (sso-key key:secret) don’t work: GoDaddy has deprecated them for Domains and the v3 API refuses them.',
      'About 60 requests a minute per token. Reads are retried; when the limit holds it fails with RATE_LIMITED.',
      'Writes are never retried, because a retried create could add a duplicate. If a write fails, make a new plan: it shows what actually landed.',
      'GoDaddy’s own NS and SOA records can’t be changed through the API.',
    ],
  },
  {
    id: 'namecheap',
    name: 'Namecheap',
    kind: 'provider',
    what: 'Registrar and DNS host. Namecheap replaces the whole zone in one call, so every apply reads the zone, merges the plan into it, writes it back, then reads it again and compares.',
    tokenUrl: 'https://ap.www.namecheap.com/settings/tools/apiaccess/',
    scopes: ['Turn API access on', 'Whitelist this machine’s public IPv4 address'],
    credentials: [
      { label: 'Namecheap username', env: 'NAMECHEAP_API_USER' },
      { label: 'API key', env: 'NAMECHEAP_API_KEY' },
      { label: 'Whitelisted public IPv4 of this machine', env: 'NAMECHEAP_CLIENT_IP' },
      { label: 'Use the Namecheap sandbox (yes/no)', env: 'NAMECHEAP_SANDBOX', optional: true },
    ],
    setup: [
      'Check you qualify: Namecheap only turns the API on for accounts with at least 20 domains, at least $50 in the account balance, or at least $50 spent in the last 2 years. Otherwise ask Namecheap support.',
      'Open Profile → Tools → Business & Dev Tools → Namecheap API Access, turn API access on and copy the API key.',
      'Under Whitelisted IPs, add the public IPv4 address of the machine that runs namewire. Namecheap refuses calls from any other address, and it doesn’t accept IPv6.',
      'Run namewire login namecheap, or set NAMECHEAP_API_USER (your username), NAMECHEAP_API_KEY and NAMECHEAP_CLIENT_IP (the address you whitelisted). namewire doesn’t look the address up itself.',
      'To use Namecheap’s sandbox (a separate account and key), also set NAMECHEAP_SANDBOX=1.',
    ],
    capabilities: [
      'Root domain: an ALIAS record is written where a CNAME can’t go.',
      'Hosts the plan doesn’t touch are written back exactly as Namecheap returned them, including MX preference, TTL, URL redirects and frames.',
      'If the zone changed between the write and the re-read, the apply fails and lists the differences; namewire undo restores the snapshot.',
      'Lowest TTL 300 seconds.',
    ],
    caveats: [
      'Records only work while the domain uses Namecheap’s own nameservers (BasicDNS or PremiumDNS). A domain on custom nameservers fails with ZONE_NOT_FOUND.',
      'A machine whose IPv4 isn’t whitelisted fails with IP_NOT_WHITELISTED. A disabled API or a wrong key fails with API_ACCESS_DISABLED: Namecheap uses one message for both.',
      'Namecheap keeps MX records only while the domain’s mail setting is Custom MX. Adding one to a domain with no mail setting switches it to Custom MX; with email forwarding or Private Email, namewire refuses and asks you to change the setting first.',
      'SRV records can’t be written through the API, so namewire won’t rewrite a zone that has them.',
      'About 20 calls a minute, and each apply uses three. Namecheap signals the limit with HTTP 405; namewire retries, then fails with RATE_LIMITED.',
    ],
  },
  {
    id: 'hostinger',
    name: 'Hostinger',
    kind: 'provider',
    what: 'Registrar and DNS host. Every change adds, changes or deletes exactly one record value; records the plan doesn’t name are never rewritten.',
    tokenUrl: 'https://hpanel.hostinger.com/profile/api',
    scopes: ['Hostinger tokens can’t be limited to DNS: each has your account’s full access. Set an expiry'],
    credentials: [{ label: 'API token', env: 'HOSTINGER_API_TOKEN' }],
    setup: [
      'In hPanel, open Account → API and create a new token.',
      'Give it an expiry date. Hostinger tokens can’t be limited to DNS: each one has the same access as your account.',
      'Run namewire login hostinger, or set HOSTINGER_API_TOKEN.',
    ],
    capabilities: [
      'Validate-only rehearsal of every planned record with Hostinger’s validate endpoint while planning. It writes nothing.',
      'Root domain: an ALIAS record is written where a CNAME can’t go.',
      'After writing, reads the zone again for up to about 30 seconds until it shows the plan, and fails if a planned change is missing or another record disappeared.',
      'Lowest TTL 300 seconds: Hostinger doesn’t publish a minimum, so lower values are raised.',
    ],
    caveats: [
      'Records only take effect while the domain uses Hostinger’s nameservers (*.dns-parking.com). namewire checks this for domains registered at Hostinger; for others the API can’t tell.',
      'Only domains registered at Hostinger are listed. A domain registered elsewhere that uses a Hostinger DNS zone still works.',
      'Hostinger applies one TTL to every value of a name and type. When other values share it, namewire keeps the existing TTL.',
      'On a domain without real mail records, Hostinger adds placeholder mail records. Adding an MX, SPF or DKIM record removes them; namewire expects this.',
      'Hostinger refuses to change a name and type that has a record disabled in hPanel (CONFLICT). Enable or delete that record in hPanel.',
      'About 90 requests a minute. namewire waits as long as Retry-After says, but repeated bursts can get your IP blocked for a while.',
    ],
  },
  {
    id: 'namify',
    name: 'Namify',
    kind: 'provider',
    what: 'DNS host for domains sold through Namify partners. Every change adds, changes or deletes one record; records the plan doesn’t name are never touched.',
    tokenUrl: 'https://docs.namify.tech/authentication',
    scopes: ['Partner API key (Settings → API Key); nk_test_ for the sandbox, nk_live_ for production'],
    credentials: [
      { label: 'API key', env: 'NAMIFY_API_KEY' },
      { label: 'Customer ID that owns the domains', env: 'NAMIFY_CUSTOMER_ID' },
      {
        label: 'API base URL (overrides the one picked from the key)',
        env: 'NAMIFY_BASE_URL',
        optional: true,
      },
    ],
    setup: [
      'In your Namify partner dashboard, open Settings → API Key and copy a key. nk_test_ keys work in the sandbox, nk_live_ keys in production.',
      'Find the customer ID that owns the domains. Namify returns it when the customer signs up, and GET /api/v1/customers/details?email=… returns it later.',
      'Activate DNS once for each domain (POST /api/v1/dns/activate). Namify won’t read or write records until you do, and namewire doesn’t do it for you.',
      'Run namewire login namify, or set NAMIFY_API_KEY and NAMIFY_CUSTOMER_ID. nk_test_ keys go to the sandbox automatically; set NAMIFY_BASE_URL only to use another API address.',
    ],
    capabilities: [
      'Lists the customer’s domain orders.',
      'Reads A, AAAA, CNAME, MX, TXT, NS and SRV records. Creates, changes and deletes A, AAAA, CNAME, MX and TXT.',
      'Namify records have no IDs, so a change replaces one value in place by its name and current value. It never moves a record to another name or type.',
      'Lowest TTL 300 seconds; lower values are raised and the plan says so.',
    ],
    caveats: [
      'The API key belongs to the partner account, and namewire only sees domains owned by the customer ID you set. A domain owned by another customer fails with ZONE_NOT_FOUND.',
      'No CNAME at the root and no ALIAS: connect www and redirect the root to it.',
      'ALIAS, CAA, NS and SRV records can’t be written. A plan that needs one is refused before anything is written.',
      'No dry run: namewire checks the plan against the record types above instead.',
      'Writes are never retried. If one times out it may still have happened: run namewire status, then make a new plan.',
      'Records only take effect while the domain uses Namify’s nameservers.',
      'About 10 requests a second per key. Reading a zone takes 7 calls, one per record type.',
    ],
  },
  {
    id: 'aws',
    name: 'AWS Route 53',
    kind: 'provider',
    what: 'DNS host. Every change in a plan is one Route 53 batch, applied all-or-nothing, then read back once Route 53 reports it in sync.',
    tokenUrl: 'https://console.aws.amazon.com/iam/home#/users',
    scopes: [
      'route53:ListHostedZones',
      'route53:ListHostedZonesByName',
      'route53:GetHostedZone (your hosted zone)',
      'route53:ListResourceRecordSets (your hosted zone)',
      'route53:ChangeResourceRecordSets (your hosted zone)',
      'route53:GetChange',
    ],
    credentials: [
      { label: 'Access key ID', env: 'AWS_ACCESS_KEY_ID' },
      { label: 'Secret access key', env: 'AWS_SECRET_ACCESS_KEY' },
      { label: 'Session token (temporary credentials only)', env: 'AWS_SESSION_TOKEN', optional: true },
    ],
    setup: [
      'In the IAM console, create a user for namewire (for example namewire-dns) with no console access. Temporary credentials from IAM Identity Center (SSO) or an assumed role also work; see step 4.',
      {
        text: 'On the user, choose Add permissions → Create inline policy → JSON and paste this least-privilege policy. Replace Z0123456789EXAMPLE with your hosted zone ID from Route 53 → Hosted zones, and add one ARN per zone namewire should manage. The two list actions need "Resource": "*" because AWS has no resource-level permissions for them; they only show zone names and IDs.',
        label: 'json',
        code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "FindHostedZones",
      "Effect": "Allow",
      "Action": ["route53:ListHostedZones", "route53:ListHostedZonesByName"],
      "Resource": "*"
    },
    {
      "Sid": "ReadAndEditThisZone",
      "Effect": "Allow",
      "Action": [
        "route53:GetHostedZone",
        "route53:ListResourceRecordSets",
        "route53:ChangeResourceRecordSets"
      ],
      "Resource": "arn:aws:route53:::hostedzone/Z0123456789EXAMPLE"
    },
    {
      "Sid": "WaitForChanges",
      "Effect": "Allow",
      "Action": "route53:GetChange",
      "Resource": "arn:aws:route53:::change/*"
    }
  ]
}`,
      },
      'On the user, open Security credentials → Create access key → Application running outside AWS. Copy the access key ID and the secret access key; AWS shows the secret once.',
      {
        text: 'Run namewire login aws and paste both values, or set the standard AWS variables. AWS_SESSION_TOKEN is only for temporary SSO or role credentials; with SSO, aws sso login followed by eval "$(aws configure export-credentials --format env)" sets all three.',
        label: 'terminal',
        code: 'export AWS_ACCESS_KEY_ID=AKIA...\nexport AWS_SECRET_ACCESS_KEY=...\nexport AWS_SESSION_TOKEN=...',
      },
      'Run namewire doctor. AWS Route 53 should be listed as OK with your hosted zones counted.',
      'At your registrar, set the domain’s nameservers to the four names in the hosted zone’s NS record (for example ns-2048.awsdns-64.com). Domains registered with Route 53 usually have this done already.',
    ],
    capabilities: [
      'Every plan is one atomic batch. namewire waits until Route 53 reports it INSYNC (up to two minutes), then reads the zone back and compares.',
      'Changing one value rewrites that record set in the same batch, with its other values unchanged. Sets the plan doesn’t name are never in the batch.',
      'Lowest TTL 0 seconds; 300 when a plan doesn’t set one.',
    ],
    caveats: [
      'Records only take effect once the registrar delegates to the hosted zone’s nameservers. Until then namewire writes the records, but visitors don’t see them.',
      'Alias records (to CloudFront, S3, load balancers) and records with a routing policy are shown in plans but never changed. A plan that would replace one stops before anything is written.',
      'No CNAME at the root, and Route 53 aliases only point at AWS resources. Use the A record the platform gives you, or connect www and redirect the root to it.',
      'No validate-only API: Route 53 checks the batch only when it is applied.',
      'AWS_ACCESS_KEY_ID already set in your shell wins over the key saved by namewire login aws. ~/.aws/credentials profiles aren’t read; export one with aws configure export-credentials --profile <name> --format env.',
      'Each record set has one TTL, so adding a value with a new TTL changes it for the existing values too.',
      'Two public hosted zones with the same name stop namewire, which lists both IDs. Keep the one whose NS set matches the registrar’s.',
      'About five API requests per second per account; throttled requests are retried with backoff.',
    ],
  },
  {
    id: 'gcp',
    name: 'Google Cloud DNS',
    kind: 'provider',
    what: 'DNS host. Every change in a plan is one atomic Cloud DNS change; namewire waits for it to finish and reads it back to check.',
    tokenUrl: 'https://console.cloud.google.com/iam-admin/serviceaccounts',
    scopes: ['DNS Editor (roles/dns.editor) on the project that holds the zone'],
    credentials: [
      {
        label: 'Service-account key: path to the JSON key file, or the JSON itself',
        env: 'GOOGLE_APPLICATION_CREDENTIALS',
      },
      { label: 'Project ID (blank: the one in the key)', env: 'GOOGLE_CLOUD_PROJECT', optional: true },
      {
        label: 'Access token, only if you have no key (gcloud auth print-access-token)',
        env: 'GOOGLE_OAUTH_ACCESS_TOKEN',
        optional: true,
      },
    ],
    setup: [
      {
        text: 'Turn on the Cloud DNS API in the project that holds your zone, or click Enable at console.cloud.google.com/apis/library/dns.googleapis.com.',
        label: 'terminal',
        code: 'gcloud services enable dns.googleapis.com --project YOUR_PROJECT',
      },
      'Create a service account on the service accounts page (Create service account). Name it something like namewire.',
      {
        text: 'Give it DNS Editor (roles/dns.editor) on the project: the narrowest built-in role that can edit records. DNS Administrator also works but adds IAM-policy rights namewire doesn’t need. To limit access further, use a custom role with only dns.managedZones.list, dns.resourceRecordSets.list, dns.resourceRecordSets.create, dns.resourceRecordSets.update, dns.resourceRecordSets.delete, dns.changes.create and dns.changes.get.',
        label: 'terminal',
        code: 'gcloud projects add-iam-policy-binding YOUR_PROJECT --member serviceAccount:namewire@YOUR_PROJECT.iam.gserviceaccount.com --role roles/dns.editor',
      },
      'Create a JSON key: open the service account, then Keys → Add key → Create new key → JSON. Keep the file somewhere safe.',
      'Run namewire login gcp and enter the key file’s path, or set GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json. The project ID comes from the key; set GOOGLE_CLOUD_PROJECT to use another.',
      'Run namewire doctor. Google Cloud DNS should be listed with your zones.',
      'At your registrar, set the domain’s nameservers to the zone’s Cloud DNS nameservers (ns-cloud-…googledomains.com).',
    ],
    capabilities: [
      'Every plan is one atomic change, sent once and never retried; reads are retried with backoff.',
      'Deletes must match the live record set exactly, so an edit made in between is refused with STALE_PLAN and nothing is written.',
      'Values that stay in a record set are written back unchanged and keep its TTL. Record sets the plan doesn’t name are never sent.',
      'Lowest TTL 1 second.',
    ],
    caveats: [
      'Records only take effect while the registrar lists the zone’s nameservers. Otherwise the changes are saved but the internet never sees them.',
      'A raw access token alone can’t be used through the CLI yet: the CLI only counts Google Cloud DNS as connected when the service-account key is set, even though GOOGLE_OAUTH_ACCESS_TOKEN is optional. Use a key.',
      'Logging in with a path stores the path, not the key. If you move the file, log in again.',
      'No CNAME at the root: Cloud DNS’s ALIAS type is in Preview, public-zone only and doesn’t work with DNSSEC, so namewire doesn’t use it. Point the root with A/AAAA records.',
      'Routing policies (geo, weighted, failover) are shown in plans but never edited.',
      'Public zones only. Two public zones for the same domain stop namewire until you remove one.',
      'If the Cloud DNS API is off for the project, the error (API_ACCESS_DISABLED) includes the link that turns it on.',
    ],
  },
  {
    id: 'azure',
    name: 'Azure DNS',
    kind: 'provider',
    what: 'DNS host. Signs in as a service principal and changes exactly the record sets a plan names, each write guarded by the set’s ETag.',
    tokenUrl: 'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade',
    scopes: ['Role: DNS Zone Contributor, scoped to the DNS zone or its resource group'],
    credentials: [
      { label: 'Tenant ID', env: 'AZURE_TENANT_ID' },
      { label: 'Client (app) ID', env: 'AZURE_CLIENT_ID' },
      { label: 'Client secret', env: 'AZURE_CLIENT_SECRET' },
      { label: 'Subscription ID', env: 'AZURE_SUBSCRIPTION_ID' },
      { label: 'Resource group', env: 'AZURE_RESOURCE_GROUP', optional: true },
      { label: 'Access token', env: 'AZURE_ACCESS_TOKEN', optional: true },
    ],
    setup: [
      'Install the Azure CLI and sign in with az login as someone who can create app registrations and assign roles.',
      {
        text: 'Create a service principal. Copy the output now: the password is shown once. appId is the client ID, password the client secret, tenant the tenant ID. It gets no role by default.',
        label: 'terminal',
        code: 'az ad sp create-for-rbac --name namewire',
      },
      {
        text: 'Give it the DNS Zone Contributor role on the DNS zone (narrowest), or on the zone’s resource group (second line). Role assignments can take a few minutes to apply.',
        label: 'terminal',
        code: 'az role assignment create --assignee <appId> --role "DNS Zone Contributor" --scope "/subscriptions/<subscription-id>/resourceGroups/<resource-group>/providers/Microsoft.Network/dnszones/rishipaul.com"\naz role assignment create --assignee <appId> --role "DNS Zone Contributor" --scope "/subscriptions/<subscription-id>/resourceGroups/<resource-group>"',
      },
      {
        text: 'Find your subscription ID.',
        label: 'terminal',
        code: 'az account show --query id --output tsv',
      },
      'Run namewire login azure, or set AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET and AZURE_SUBSCRIPTION_ID. Set AZURE_RESOURCE_GROUP only if two resource groups hold zones with the same name.',
      'Run namewire doctor. It lists the zones the service principal can see.',
      'At the company you bought the domain from, set the nameservers to the zone’s Azure nameservers (ns1-0x.azure-dns.com and friends, shown in the portal and by namewire doctor).',
    ],
    capabilities: [
      'Every write carries the record set’s ETag. If someone edits the set in between, Azure refuses and namewire stops with STALE_PLAN instead of overwriting.',
      'Reads each record set back after writing and checks it holds exactly what was planned. Values the plan didn’t name stay as they are.',
      'Lowest TTL 1 second.',
    ],
    caveats: [
      'Records only take effect once the registrar uses the zone’s Azure nameservers. Azure DNS isn’t a registrar, so namewire can’t change them for you.',
      'A raw access token alone can’t be used through the CLI yet: the CLI only counts Azure DNS as connected when the tenant ID, client ID and client secret are set, even though AZURE_ACCESS_TOKEN is optional. Use the service principal.',
      'No CNAME at the root: Azure only flattens the root for Azure resources. Point the root with A/AAAA records and www with a CNAME.',
      'Alias record sets (following an Azure resource such as a public IP or Front Door) show as ALIAS in plans and are never changed. A plan that would change one is refused.',
      'The TTL belongs to the record set. namewire sets it on sets it creates or fully owns, and leaves it alone otherwise.',
      'Limits: 20 records per record set and 10,000 record sets per zone. Throttled requests are retried, honouring Retry-After.',
    ],
  },
  {
    id: 'vercel',
    name: 'Vercel',
    kind: 'target',
    what: 'Adds the domain to the project and reads the exact records that project wants.',
    tokenUrl: 'https://vercel.com/account/settings/tokens',
    scopes: ['Scope: only the team that owns the project', 'Expiration: your choice'],
    credentials: [
      { label: 'Access token', env: 'VERCEL_TOKEN' },
      { label: 'Team ID (team projects only)', env: 'VERCEL_TEAM_ID', optional: true },
    ],
    setup: [
      'Create a token on the tokens page, scoped to only the team that owns the project, with an expiry.',
      'Team projects also need the team ID: the orgId in .vercel/project.json when it starts with team_.',
      'Run namewire login vercel, or set VERCEL_TOKEN (and VERCEL_TEAM_ID).',
      'Link the project with vercel link so namewire can detect it.',
    ],
    capabilities: [
      'Detected from .vercel/project.json, or from vercel.json using the folder name (you confirm it).',
      'Reads the records each project wants; nothing is hard-coded.',
    ],
    caveats: [
      'If the domain is claimed elsewhere on Vercel, an ownership TXT record arrives as a short second plan.',
      'Stops if another project already has the domain.',
      'If your domain has CAA records, they must allow letsencrypt.org.',
    ],
  },
  {
    id: 'netlify',
    name: 'Netlify',
    kind: 'target',
    what: 'Adds the domain as the site’s custom domain, or as an alias if it already has one.',
    tokenUrl: 'https://app.netlify.com/user/applications#personal-access-tokens',
    scopes: ['Personal access token (Netlify has no narrower scope); set an expiry'],
    credentials: [{ label: 'Personal access token', env: 'NETLIFY_AUTH_TOKEN' }],
    setup: [
      'Create a personal access token with a short expiry. Your account must be a Developer or Owner on the team.',
      'Run namewire login netlify, or set NETLIFY_AUTH_TOKEN.',
      'Link the site with netlify link so namewire can detect it.',
    ],
    capabilities: [
      'Detected from .netlify/state.json. netlify.toml alone has no site ID, so you are asked.',
      'Subdomain: a CNAME to the site’s netlify.app host. Root: an A record to 75.2.60.5.',
      'Keeps the site’s other domain aliases.',
    ],
    caveats: [
      'If Netlify asks for a netlify-challenge TXT record, add the domain once in the Netlify UI, then run connect again.',
      'High-Performance Edge sites use different records: use paste-records mode with the values Netlify shows.',
      'If your domain has CAA records, they must allow letsencrypt.org.',
    ],
  },
  {
    id: 'fly',
    name: 'Fly.io',
    kind: 'target',
    what: 'Requests a certificate for the app, writes the records and checks the certificate.',
    tokenUrl: 'https://fly.io/dashboard/personal/tokens',
    scopes: ['Narrowest: an app-scoped deploy token, fly tokens create deploy -a <app>'],
    credentials: [{ label: 'API token', env: 'FLY_API_TOKEN' }],
    setup: [
      'Create an app-scoped deploy token with fly tokens create deploy -a <app>, or use the tokens page.',
      'Run namewire login fly and paste the whole FlyV1 … string, or set FLY_API_TOKEN.',
    ],
    capabilities: [
      'Detected from app = "…" in fly.toml.',
      'The certificate is requested before DNS changes, so a move has no gap.',
    ],
    caveats: [
      'A root domain switches to Fly’s A and AAAA addresses in a short second plan.',
      'Let’s Encrypt allows 50 certificates per registered domain per week.',
      'If your domain has CAA records, they must allow letsencrypt.org.',
    ],
  },
  {
    id: 'render',
    name: 'Render',
    kind: 'target',
    what: 'Adds the domain to a web service or static site, writes the records Render needs and waits for Render to verify them.',
    tokenUrl: 'https://dashboard.render.com/u/settings?add-api-key',
    scopes: [
      'Workspace: only the one that owns the service',
      'Services: Read & write (custom domains belong to the service; Render has no narrower permission)',
    ],
    credentials: [{ label: 'API key', env: 'RENDER_API_KEY' }],
    setup: [
      'Open the API keys page and click Create API key.',
      'Workspace: pick only the workspace that owns the service.',
      'Permissions: give Services Read & write. Leave everything else cleared.',
      'Copy the key; Render shows it once. Run namewire login render, or set RENDER_API_KEY.',
      'Find the service ID: open the service in the dashboard. It is the srv-… part of the URL. The exact service name also works if no other service has it.',
    ],
    capabilities: [
      'Detected from render.yaml: the first service name in it, which you confirm. A Blueprint can hold several services; pick one with --project.',
      'Subdomain: a CNAME to the service’s own onrender.com host. Root: an A record to 216.24.57.1, Render’s load balancer.',
      'Disconnect and move detach the domain from the service as a step in the plan.',
    ],
    caveats: [
      'Adding shop.com makes Render add www.shop.com as a redirect, and the other way round. namewire points only the name you connect and says so in the plan; connect the other name too for the redirect to work.',
      'If Cloudflare hosts your DNS, check a root domain in Render’s dashboard: Render asks Cloudflare users for a CNAME, but namewire writes the A record.',
      'Render is IPv4 only. The plan replaces other pointing records at the connected name, AAAA included.',
      'Render doesn’t say which service owns a domain. If another service holds it, attach stops with a conflict and changes nothing on Render.',
      'Live means Render reports the domain as verified. Render issues the certificate shortly after.',
      'Background workers, cron jobs and private services have no public address and are refused. Wildcard domains aren’t supported.',
      'If your domain has CAA records, they must allow letsencrypt.org and pki.goog.',
      'Each Render plan includes a few custom domains (Hobby 2, Pro 15); extra ones are billed.',
    ],
  },
  {
    id: 'railway',
    name: 'Railway',
    kind: 'target',
    what: 'Adds the domain to a service, then writes the exact records Railway makes for it and waits for HTTPS.',
    tokenUrl: 'https://railway.com/account/tokens',
    scopes: [
      'Workspace: only the workspace that owns the project (a workspace token, not "No workspace")',
      'Project tokens do not work here: they use a different header and are not supported yet',
    ],
    credentials: [{ label: 'Account or workspace token', env: 'RAILWAY_API_TOKEN' }],
    setup: [
      'Create a token on the tokens page. Choose the workspace that owns the project: a workspace token can’t reach your other workspaces.',
      'Run namewire login railway, or set RAILWAY_API_TOKEN. Project tokens (RAILWAY_TOKEN) don’t work.',
      {
        text: 'Run railway link in the repo and namewire reads the project and service from it. Otherwise give the project as <projectId>/<serviceId>, both from the service’s URL on Railway (railway.com/project/<projectId>/service/<serviceId>).',
        label: 'terminal',
        code: 'railway link',
      },
      'namewire uses the production environment. For another one, add it as a third part: <projectId>/<serviceId>/<environment name or ID>.',
    ],
    capabilities: [
      'Detected from railway link (confidence 0.9). railway.json or railway.toml alone hold no IDs, so you are asked for them.',
      'Connecting takes two plans. Railway only makes the domain’s address once the domain is added, so the first plan adds it. The second, short plan writes the CNAME and ownership TXT record Railway then names. You approve each one.',
      'Live means Railway has seen the TXT record and issued the HTTPS certificate.',
      'Disconnect and move remove the domain from the service as a step in the plan.',
    ],
    caveats: [
      'A root domain gets a CNAME too. namewire writes it as an ALIAS where your DNS host has one, and otherwise stops and suggests www.',
      'Railway needs both records: without the TXT record the site answers 404.',
      'Cloudflare proxy: set SSL/TLS to Full, not Full (strict). Names deeper than one level (a.b.shop.com) must be DNS only.',
      'If the domain is already on another Railway service, adding it fails with a conflict. namewire never moves it.',
      'If your domain has CAA records, they must allow letsencrypt.org.',
      'Custom domain limits: Trial 1, Hobby 2 per service, Pro 20 per service.',
    ],
  },
  {
    id: 'server',
    name: 'Server',
    kind: 'target',
    what: 'Any VPS, cloud server or Droplet. The project is the server’s public IP: an A record for IPv4, AAAA for IPv6.',
    scopes: [],
    credentials: [],
    setup: [
      'Give the server a reserved (static) public IP, such as an Elastic IP on AWS.',
      'Run namewire connect <domain> --target server --ip <address>. No login needed.',
      'Add the Caddyfile or certbot command connect prints, so the server serves HTTPS.',
    ],
    capabilities: [
      'Detected from a Dockerfile with no Vercel, Netlify, Fly, Render or Railway config; you are asked for the IP.',
      'Private and reserved addresses are refused.',
    ],
    caveats: [
      'namewire can’t tell whether an IP is static. A new IP after a restart leaves the domain pointing at nothing. Every plan for a server repeats this warning.',
      'The certificate lives on your server, so namewire can’t issue it.',
    ],
  },
]

export const GAPS = [
  'More DNS providers are planned: Name.com and DigitalOcean (v1.1), then Gandi, IONOS and Dynadot (v1.2).',
  'More targets are planned: Cloudflare Pages, DigitalOcean, Firebase and Amplify. Until then, the server target or paste-records mode covers many of them.',
  'Site builders without a domain API (Lovable, Bolt, Framer, Webflow) work through paste-records mode, in the CLI with --records.',
  'The MCP server plans with a target only; paste-records mode is CLI-only.',
]

/** namewire's own variables. Each plugin's key variables are added from PLUGINS. */
const GENERAL_ENV: [string, string][] = [
  ['NAMEWIRE_HOME', 'Where plans, snapshots and config.json live. Default ~/.namewire.'],
  ['NAMEWIRE_NO_PROMO', 'Any value turns off the one-line GitHub star note after interactive runs.'],
  ['CI', 'CI=true turns off prompts. Any value turns off the star note.'],
  ['DEBUG', 'Any value prints the underlying error cause after the message.'],
]

export const ENV_VARS: [string, string][] = [
  ...GENERAL_ENV,
  ...PLUGINS.flatMap((p) =>
    p.credentials.map((c): [string, string] => [
      c.env,
      `${p.name}: ${c.label}${c.optional ? ' (optional)' : ''}.`,
    ]),
  ),
]

export const MCP_TOOL_DOCS = [
  {
    name: 'detect_project',
    inputs: 'dir? (string): project folder, default the server’s working folder',
    does: 'Finds where the project is deployed from its files.',
    writes: false,
  },
  {
    name: 'plan_connect',
    inputs:
      'domain (string), target (vercel, netlify, fly, render, railway, server), project (string; the IP for server), provider? (string)',
    does: 'Builds a plan and returns its ID and the exact changes to show you. Changes nothing.',
    writes: false,
  },
  {
    name: 'apply_plan',
    inputs: 'planId (string, plan_…)',
    does: 'Applies an approved plan by ID. Refused if DNS changed since planning. Snapshot first, then waits up to two minutes for DNS and HTTPS.',
    writes: true,
  },
  {
    name: 'status',
    inputs: 'domain? (string): default every domain in the lockfile',
    does: 'DNS, HTTPS, drift and expiry for managed domains.',
    writes: false,
  },
  {
    name: 'check_availability',
    inputs: 'names (1 to 20 strings)',
    does: 'Is a name available to register, and roughly what it costs. Never buys anything.',
    writes: false,
  },
] as const

/** When each error code shows up. The fixes themselves come from core's ERROR_FIXES. */
export const ERROR_WHEN: Record<ErrorCode, string> = {
  AUTH_FAILED:
    'A provider or platform rejected the key, the key lacks a permission, or a Porkbun key is limited to other domains.',
  API_ACCESS_DISABLED:
    'API access is off for the domain or account, e.g. Porkbun’s per-domain opt-in, a Namecheap or GoDaddy account that doesn’t qualify for the API, or the Cloud DNS API turned off in the project.',
  IP_NOT_WHITELISTED:
    'The key only accepts API calls from allow-listed IP addresses (a Porkbun key option; always on at Namecheap).',
  RATE_LIMITED: 'Too many requests in a short time.',
  CONFLICT:
    '“… is attached to another … project”, or “… already has … records, so it can’t also be a CNAME”.',
  STALE_PLAN: '“DNS for … changed after plan … was made.” Raised at apply.',
  PLAN_NOT_FOUND: 'A plan ID or snapshot that isn’t saved on this machine.',
  ZONE_NOT_FOUND: '“None of your connected accounts manage …”, or the domain isn’t in namewire.lock.',
  VALIDATION:
    'A DNS rule or input problem: a CNAME at the root, a private IP, a missing domain, or “This plan changes DNS and needs a yes.”',
  CAA_BLOCKED: '“… only allows certificates from …”. Checked while planning.',
  NOT_DETECTED: '“Could not tell where … is deployed.” In scripts only; a terminal asks instead.',
  NOT_CONFIGURED: '“No … key found”, “No DNS provider connected”, or an unknown service id.',
  ROLLBACK_FAILED:
    'Raised at apply when the provider failed part-way through the changes and putting the records back from the snapshot failed too. Otherwise a part-way failure is rolled back automatically and you see the provider’s own error.',
  DETACH_FAILED:
    'After disconnect or move changed DNS, the old project still holds the domain: the platform refused, or the new site wasn’t live yet. DNS is not rolled back.',
  NETWORK: 'A provider or the domain registry couldn’t be reached.',
  PROVIDER_ERROR: 'Anything a provider said that namewire has no better code for. Its own words are shown.',
}

export const TOC: TocItem[] = [
  { id: 'install', label: 'Install' },
  { id: 'quickstart', label: 'Quickstart' },
  { id: 'how-it-works', label: 'How it works' },
  {
    id: 'cli',
    label: 'CLI reference',
    children: [
      { id: 'cli-global', label: 'Global behaviour' },
      ...COMMANDS.map((c) => ({ id: `cli-${c.name}`, label: c.name })),
    ],
  },
  {
    id: 'plugins',
    label: 'Providers and targets',
    children: [
      ...PLUGINS.map((p) => ({ id: `plugin-${p.id}`, label: p.name })),
      { id: 'plugins-gaps', label: 'Known gaps' },
    ],
  },
  {
    id: 'configuration',
    label: 'Configuration',
    children: [
      { id: 'config-project', label: 'domains.config.ts' },
      { id: 'config-global', label: 'Machine config' },
      { id: 'config-lock', label: 'namewire.lock' },
      { id: 'config-home', label: 'NAMEWIRE_HOME' },
      { id: 'config-env', label: 'Environment variables' },
    ],
  },
  { id: 'mcp', label: 'MCP server', children: [{ id: 'mcp-safety', label: 'Safety model' }] },
  { id: 'web-app', label: 'Web app (beta)' },
  {
    id: 'troubleshooting',
    label: 'Troubleshooting',
    children: [{ id: 'troubleshooting-codes', label: 'Error codes' }],
  },
  { id: 'writing-a-plugin', label: 'Writing a plugin' },
  { id: 'contribute', label: 'Contribute' },
]
