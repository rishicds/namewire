import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { buttonStyles, ThemeSwitcher } from '@/design-system'
import { Logo } from './logo'
import { StarButton } from './star-button'

const NAV = [
  { href: '/#how', label: 'How it works' },
  { href: '/#doors', label: 'CLI & MCP' },
  { href: '/#coverage', label: 'Coverage' },
  { href: '/design', label: 'Design system' },
]

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-bg/70 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/55">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Link href="/" className="rounded-md">
          <Logo />
          <span className="sr-only">home</span>
        </Link>
        <nav aria-label="Main" className="hidden flex-1 md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-md px-3 py-2 text-sm text-fg-muted transition-colors hover:text-fg"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <StarButton />
          <ThemeSwitcher />
          <Link
            href="/connect"
            className={buttonStyles({ size: 'sm', className: 'ml-2 hidden sm:inline-flex' })}
          >
            Connect a domain <ArrowRight aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  )
}
