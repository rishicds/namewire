import Link from 'next/link'
import { cn } from '@/design-system'
import s from '@/design-system/orbit.module.css'
import { CopyCommand } from './copy-command'
import { introStartScript } from './intro'
import { SkyVideo } from './sky-video'

/** The first screen: a painted night sky, the promise, and the two ways in. */
export function Hero() {
  return (
    <section className={s.frame} aria-labelledby="hero-title">
      <SkyVideo />
      <div className={s.veil} />
      <div className={s.screen}>
        <div className={s.hero}>
          <a href="#mcp" className={s.pill}>
            <span className={s.chip}>New</span>
            <span className={s.pillLabel}>Now with an MCP server</span>
            <svg className={s.arrow} viewBox="0 0 9.5 8" fill="none" aria-hidden>
              <path
                d="M0.7 4H8.8M5.6 0.75 8.85 4 5.6 7.25"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
          <h1 id="hero-title">
            <span className={s.ln}>
              <span className={s.lnI}>Point any domain</span>
            </span>
            <span className={s.ln}>
              <span className={s.lnI}>at any site</span>
            </span>
          </h1>
          <p>
            No more fiddling with DNS records:{' '}
            <span className="max-sm:block">see the plan, say yes, you&apos;re live</span>
          </p>
          <div className={s.cta}>
            <CopyCommand />
            <Link href="/connect" className={cn(s.btn, s.solid)} data-intro-last>
              Connect a domain
            </Link>
          </div>
        </div>
      </div>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static intro script (no user input) */}
      <script dangerouslySetInnerHTML={{ __html: introStartScript }} />
    </section>
  )
}
