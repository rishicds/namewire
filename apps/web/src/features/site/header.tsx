import Link from 'next/link'
import { cn } from '@/design-system'
import s from '@/design-system/orbit.module.css'
import { Logo } from './logo'
import { MobileMenu } from './menu'
import { NAV } from './nav'
import { StarButton } from './star-button'

/**
 * The Orbit header bar. Absolutely placed at the top of every page: on `/` it sits over the
 * hero's black sky; other pages leave `--bar-space` free for it.
 */
export function SiteHeader() {
  return (
    <header className={s.bar} data-open="false">
      <Link href="/" className={s.brand} aria-label="namewire home">
        <Logo />
      </Link>
      <nav className={s.links} aria-label="Primary">
        {NAV.map((item) => (
          <a key={item.label} href={item.href}>
            {item.label}
          </a>
        ))}
      </nav>
      <div className={s.actions}>
        <StarButton className={cn(s.btn, s.ghost)} countClassName={s.count} iconClassName={s.starIcon} />
        <Link href="/connect" className={cn(s.btn, s.ghost, s.app)}>
          Connect a domain <span className={s.beta}>Beta</span>
        </Link>
        <MobileMenu />
      </div>
    </header>
  )
}
