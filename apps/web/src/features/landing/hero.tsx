import { Download, Star } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/design-system'
import s from '@/design-system/orbit.module.css'
import { BLOG_URL, CORE_NPM_URL, formatStars, getDownloadCount, getStarCount, REPO_URL } from '@/lib/site'
import { CopyCommand, CopyPrompt } from './copy-command'
import { introStartScript } from './intro'
import { SkyVideo } from './sky-video'

/** The first screen: a painted night sky, the promise, and the two ways in. */
export async function Hero() {
  const [downloads, stars] = await Promise.all([getDownloadCount(), getStarCount()])
  return (
    <section className={s.frame} aria-labelledby="hero-title">
      <SkyVideo />
      <div className={s.veil} />
      <div className={s.screen}>
        <div className={s.hero}>
          <a href={BLOG_URL} className={s.pill}>
            <span className={s.chip}>New</span>
            <span className={s.pillLabel}>Read the launch story</span>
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
          <CopyCommand />
          <div className={s.cta}>
            <CopyPrompt />
            <Link href="/connect" className={cn(s.btn, s.solid)}>
              Connect a domain
            </Link>
          </div>
          <div className={s.proof} data-intro-last>
            <a
              href="https://www.producthunt.com/products/namewire?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-namewire"
              target="_blank"
              rel="noopener noreferrer"
              className={s.ph}
            >
              {/* biome-ignore lint/performance/noImgElement: Product Hunt's own badge, served by them */}
              <img
                alt="namewire on Product Hunt"
                width={250}
                height={54}
                src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1371974&theme=dark&t=1797778815872"
              />
            </a>
            {stars !== null ? (
              <a href={REPO_URL} className={s.stat}>
                <Star aria-hidden className={cn(s.statIcon, s.statStar)} />
                <b>{formatStars(stars)}</b> GitHub stars
              </a>
            ) : null}
            {downloads ? (
              <a href={CORE_NPM_URL} className={s.stat}>
                <Download aria-hidden className={s.statIcon} />
                <b>{downloads.toLocaleString('en-US')}</b> npm downloads
              </a>
            ) : null}
          </div>
        </div>
      </div>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static intro script (no user input) */}
      <script dangerouslySetInnerHTML={{ __html: introStartScript }} />
    </section>
  )
}
