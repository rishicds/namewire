import Link from 'next/link'
import { ThemeSwitcher } from '@/design-system'
import { NPM_URL, REPO_URL } from '@/lib/site'
import { GitHubMark } from './github-mark'
import { LogoMark } from './logo'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/connect', label: 'Connect a domain' },
      { href: '/#how', label: 'How it works' },
      { href: '/#coverage', label: 'Providers and targets' },
    ],
  },
  {
    title: 'Developers',
    links: [
      { href: '/#cli', label: 'CLI' },
      { href: '/#mcp', label: 'MCP server' },
      { href: NPM_URL, label: 'npm package' },
      { href: `${REPO_URL}/blob/main/CONTRIBUTING.md`, label: 'Contributing' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: '/design', label: 'Design system' },
      { href: REPO_URL, label: 'Source code' },
      { href: `${REPO_URL}/blob/main/LICENSE`, label: 'MIT license' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="grid content-start gap-4">
          <span className="inline-flex items-center gap-2.5 text-lg font-medium">
            <LogoMark className="h-[1.1rem] w-7 overflow-visible" />
            namewire
          </span>
          <p className="max-w-xs text-sm text-fg-muted">
            Connect any domain to any website. Free and open source, with one engine behind the web app, the
            CLI and the MCP server.
          </p>
          <a
            href={REPO_URL}
            className="inline-flex w-fit items-center gap-2 text-sm text-fg-muted transition-colors hover:text-fg"
          >
            <GitHubMark className="size-4" /> {new URL(REPO_URL).pathname.slice(1)}
          </a>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm text-fg-subtle">{col.title}</h2>
            <ul className="mt-4 grid gap-2.5">
              {col.links.map((l) => {
                const cls = 'text-sm text-fg-muted transition-colors hover:text-fg'
                // Section links stay plain anchors so Lenis can glide to them.
                return (
                  <li key={l.label}>
                    {l.href.startsWith('/') && !l.href.includes('#') ? (
                      <Link href={l.href} className={cls}>
                        {l.label}
                      </Link>
                    ) : (
                      <a href={l.href} className={cls}>
                        {l.label}
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-border px-5 py-6 text-xs text-fg-subtle">
        <span>© 2026 namewire contributors · MIT</span>
        <span>
          Registrar and platform names are trademarks of their owners. namewire is not affiliated with them.
        </span>
        <span className="appearance flex items-center gap-2">
          Appearance <ThemeSwitcher />
        </span>
      </div>
    </footer>
  )
}
