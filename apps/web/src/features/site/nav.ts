import { REPO_URL } from '@/lib/site'

/** Primary navigation: the landing sections, then the README on GitHub. */
export const NAV = [
  { href: '/#how', label: 'How it works' },
  { href: '/#safety', label: 'Safety' },
  { href: '/#cli', label: 'CLI' },
  { href: '/#mcp', label: 'MCP' },
  { href: `${REPO_URL}#readme`, label: 'Docs' },
] as const
