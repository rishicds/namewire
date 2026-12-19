import { BookOpen } from 'lucide-react'
import { buttonStyles, CopyButton } from '@/design-system'
import { StarButton } from '@/features/site/star-button'
import { REPO_URL } from '@/lib/site'
import { Em } from './section'

export function OssCta() {
  return (
    <section aria-labelledby="oss-title" className="mx-auto max-w-6xl px-5 pb-24 sm:pb-32">
      <div className="hairline relative isolate overflow-hidden rounded-[2rem] bg-surface px-6 py-20 text-center sm:px-16">
        <div aria-hidden className="absolute inset-0 -z-10 bg-dots mask-fade" />
        <div
          aria-hidden
          className="absolute -bottom-40 left-1/2 -z-10 h-80 w-[48rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--glow),transparent)] blur-2xl"
        />
        <p className="font-mono text-xs tracking-[0.18em] text-accent uppercase">Open source</p>
        <h2 id="oss-title" className="mx-auto mt-4 max-w-3xl text-display font-semibold">
          If namewire saves you an evening, <Em>star</Em> it.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-fg-muted">
          Stars are how other people find it. Free CLI, open core, MIT licensed: add a registrar or a platform
          as a plugin. The contributing guide is written for humans and for coding agents.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <StarButton size="lg" className="h-14 text-base shadow-glow" />
          <a
            href={`${REPO_URL}/blob/main/CONTRIBUTING.md`}
            className={buttonStyles({ size: 'lg', variant: 'outline' })}
          >
            <BookOpen aria-hidden /> How to contribute
          </a>
        </div>
        <div className="mx-auto mt-8 flex h-12 w-fit items-center gap-1 rounded-lg border border-white/10 bg-term-bg pr-1.5 pl-4 font-mono text-sm text-term-fg [color-scheme:dark]">
          <span aria-hidden className="text-term-accent">
            $
          </span>
          <span className="mr-2">npx namewire</span>
          <CopyButton value="npx namewire" label="Copy command" />
        </div>
      </div>
    </section>
  )
}
