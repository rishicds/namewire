import Link from 'next/link'
import { ThemeSwitcher } from '@/design-system'
import { BLOG_URL, CONTACT, NPM_URL, REPO_URL } from '@/lib/site'
import { BRAND_LOGOS } from './brand-logos'
import { GitHubMark } from './github-mark'
import { LogoMark } from './logo'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '/#how', label: 'How it works' },
      { href: '/#agents', label: 'Coding agents' },
      { href: '/#coverage', label: 'Providers and targets' },
      { href: '/connect', label: 'Web app (beta)' },
      // Opens the chat with Wire, the landing companion (also after it was hidden).
      { href: '/#ask-wire', label: 'Ask Wire' },
    ],
  },
  {
    title: 'Developers',
    links: [
      { href: '/docs', label: 'Docs' },
      { href: '/blogs', label: 'Guides' },
      { href: '/#cli', label: 'CLI' },
      { href: '/#mcp', label: 'MCP server' },
      { href: NPM_URL, label: 'npm package' },
      { href: `${REPO_URL}/blob/main/CONTRIBUTING.md`, label: 'Contributing' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: BLOG_URL, label: 'Launch story' },
      { href: '/design', label: 'Design system' },
      { href: REPO_URL, label: 'Source code' },
      { href: `${REPO_URL}/blob/main/LICENSE`, label: 'MIT license' },
      { href: CONTACT.issues, label: 'Report an issue' },
      { href: '/contact', label: 'Contact' },
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms' },
    ],
  },
]

/** Compact strip of what works today; the full band sits under the hero on the home page. */
function WorksWith() {
  return (
    <section aria-labelledby="footer-works-with" className="border-b border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-8 md:flex-row md:items-center md:justify-between">
        <h2 id="footer-works-with" className="text-sm text-fg-subtle">
          Works today with
        </h2>
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-4">
          {BRAND_LOGOS.map((logo) => (
            <li
              key={logo.name}
              title={logo.name}
              className="text-fg-subtle transition-colors duration-200 hover:text-fg"
            >
              <svg viewBox={logo.viewBox} role="img" aria-label={logo.name} className="size-5 fill-current">
                <path d={logo.path} />
              </svg>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <WorksWith />
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-5 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-12 md:py-16">
        <div className="col-span-2 grid content-start gap-4 md:col-span-1">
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
          <a
            href="https://www.producthunt.com/products/namewire?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-namewire"
            target="_blank"
            rel="noopener noreferrer"
            className="w-fit"
          >
            {/* biome-ignore lint/performance/noImgElement: Product Hunt's own badge, served by them */}
            <img
              alt="namewire - Connect any domain to any site, with a plan you approve | Product Hunt"
              width={250}
              height={54}
              src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1371974&theme=light&t=1797778815872"
            />
          </a>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm text-fg-subtle">{col.title}</h2>
            <ul className="mt-2 grid md:mt-4 md:gap-2.5">
              {col.links.map((l) => {
                const cls =
                  'inline-flex min-h-11 items-center text-sm text-fg-muted transition-colors hover:text-fg md:min-h-0'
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
        <span>
          © 2026 namewire contributors · MIT · Made by{' '}
          <a
            href="https://rishipaul.com"
            className="text-fg-muted underline underline-offset-4 hover:text-fg"
          >
            Rishi
          </a>
        </span>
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
