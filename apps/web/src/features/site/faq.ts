import { PROVIDERS, TARGETS } from '@/features/landing/data'
import { AUTHOR, REPO_URL } from '@/lib/site'
import type { MascotMood } from './mascot'

/**
 * What Wire (the landing companion) can answer. Prebuilt only: no free text, no network.
 * Answers are 1–3 short sentences; `code` in backticks renders as code. Links are in-page
 * anchors (`/#id`), docs sections (`/docs#id`), app routes or GitHub. faq.test.ts checks them.
 */
export interface Faq {
  id: string
  q: string
  a: string
  mood: MascotMood
  links?: { label: string; href: string }[]
}

const names = (list: { name: string }[]) => list.map((p) => p.name)
const join = (list: string[]) =>
  list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
const sites = TARGETS.flatMap((t) => t.names)

export const LIVE_PROVIDERS = names(PROVIDERS.filter((p) => p.release === 'live'))
export const LIVE_SITES = names(sites.filter((t) => t.release === 'live'))
export const SOON = names([...PROVIDERS, ...sites].filter((p) => p.release === 'soon'))
const GUIDED = names(PROVIDERS.filter((p) => p.release === 'guided'))

export const GREETING = 'Hi! I’m Wire. What do you want to know?'

export const FAQ: Faq[] = [
  {
    id: 'what',
    q: 'What does namewire do?',
    a: 'It connects any domain to any website. It finds where your domain’s DNS lives and where your site is deployed, shows you a plan of exactly what will change, and changes nothing until you say yes. Then it checks the site is live with HTTPS.',
    mood: 'happy',
    links: [{ label: 'How it works', href: '/#how' }],
  },
  {
    id: 'install',
    q: 'How do I install it?',
    a: 'You don’t have to: paste the prompt from the top of this page into your coding agent, or run `npx namewire connect` yourself (Node 22.18 or newer). Agents can also use it as an MCP server with `npx namewire mcp`, and the web app is in beta.',
    mood: 'excited',
    links: [
      { label: 'Install guide', href: '/docs#install' },
      { label: 'Preview the web app', href: '/connect' },
    ],
  },
  {
    id: 'free',
    q: 'Is it free?',
    a: 'Yes, all of it, and it’s open source under the MIT license. The CLI and MCP server need no account and talk to your DNS provider and host straight from your machine. The web app (beta) is free too; it needs a sign-in.',
    mood: 'love',
    links: [{ label: 'Source on GitHub', href: REPO_URL }],
  },
  {
    id: 'who',
    q: 'Who made it?',
    a: `${AUTHOR.name} made it, with help from open-source contributors.`,
    mood: 'proud',
    links: [
      { label: new URL(AUTHOR.url).hostname, href: AUTHOR.url },
      { label: 'Contributors on GitHub', href: `${REPO_URL}/graphs/contributors` },
    ],
  },
  {
    id: 'safe',
    q: 'Is it safe for my live site?',
    a: 'Every change is shown first as a plan, and nothing moves until you say yes. It only edits records it created, flags takeovers, saves a snapshot so `namewire undo` can roll back, and never overwrites a whole zone blindly.',
    mood: 'proud',
    links: [{ label: 'How it stays safe', href: '/#safety' }],
  },
  {
    id: 'coverage',
    q: 'Which providers and hosts work?',
    a: `DNS today: ${join(LIVE_PROVIDERS)}${GUIDED.length ? `, plus guided steps for ${join(GUIDED)}` : ''}. Sites today: ${join(LIVE_SITES)}. Coming soon: ${join(SOON)}.`,
    mood: 'excited',
    links: [{ label: 'See the full list', href: '/#coverage' }],
  },
  {
    id: 'agents',
    q: 'Can my AI agent use it?',
    a: 'Yes. The MCP server gives agents detect, plan, apply-by-ID, status and availability checks. Applying takes only a plan ID you’ve been shown, and your client asks you before it runs.',
    mood: 'curious',
    links: [{ label: 'MCP server docs', href: '/docs#mcp' }],
  },
  {
    id: 'keys',
    q: 'Where are my API keys stored?',
    a: 'With the CLI and MCP server: in your OS keychain or environment variables (or your project’s `.env` with `namewire login --env`), never on a namewire server. In the web app (beta): encrypted with a key unique to your account, and removable any time.',
    mood: 'focused',
    links: [{ label: 'Configuration', href: '/docs#config-env' }],
  },
  {
    id: 'keys-needed',
    q: 'Do I need API keys?',
    a: 'To let namewire make the changes, yes: a token from your DNS provider and, for most hosts, one from your platform. `namewire login` opens the right page and asks only for the narrowest permissions. Where a company has no API, namewire shows the steps instead.',
    mood: 'focused',
    links: [{ label: 'Provider setup', href: '/docs#plugins' }],
  },
  {
    id: 'not-live',
    q: 'What if it isn’t live after applying?',
    a: 'DNS and certificates can take a few minutes. namewire says which step it’s waiting on; run `namewire status` to check again. If you want the old setup back, `namewire undo` restores the snapshot taken before the change, through the same plan-and-yes flow.',
    mood: 'curious',
    links: [{ label: 'Troubleshooting', href: '/docs#troubleshooting' }],
  },
  {
    id: 'contribute',
    q: 'How can I contribute?',
    a: 'Add your registrar or platform as a plugin: one adapter package, with a guide written for humans and coding agents. Issues and pull requests are welcome too.',
    mood: 'love',
    links: [
      { label: 'Contribute', href: '/docs#contribute' },
      { label: 'Add a provider', href: `${REPO_URL}/blob/main/docs/writing-a-plugin.md` },
      { label: 'GitHub', href: REPO_URL },
    ],
  },
]
