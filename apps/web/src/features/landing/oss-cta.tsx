import { BookOpen } from 'lucide-react'
import { buttonStyles, CopyButton } from '@/design-system'
import { Mascot } from '@/features/site/mascot'
import { StarButton } from '@/features/site/star-button'
import { CORE_NPM_URL, DOWNLOADS_NOTE, getDownloadCount, REPO_URL } from '@/lib/site'

export async function OssCta() {
  const downloads = await getDownloadCount()
  return (
    <section
      id="oss"
      aria-labelledby="oss-title"
      className="mx-auto max-w-6xl px-5 pt-12 pb-24 max-sm:pb-16 sm:pt-16 sm:pb-32"
    >
      <div className="rounded-xl border border-border bg-surface px-6 py-16 text-center max-sm:px-5 max-sm:py-10 sm:px-16 sm:py-20">
        <Mascot pose="star" mood="love" className="mx-auto mb-6 w-32" />
        <p className="text-sm text-fg-subtle">Open source</p>
        <h2 id="oss-title" className="mx-auto mt-3 max-w-3xl text-display font-medium">
          If namewire saves you an evening, star it
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg text-fg-muted">
          Stars are how other people find it. Free CLI, open core, MIT licensed: add a registrar or a platform
          as a plugin. The contributing guide is written for humans and for coding agents.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3 max-sm:mt-8">
          <StarButton
            className={buttonStyles({ size: 'lg', className: 'gap-0 overflow-hidden' })}
            countClassName="-mr-5 ml-4 flex h-full items-center border-l border-ink-dark/20 px-4 font-mono text-sm tabular-nums"
          />
          <a
            href={`${REPO_URL}/blob/main/CONTRIBUTING.md`}
            className={buttonStyles({ size: 'lg', variant: 'outline' })}
          >
            <BookOpen aria-hidden /> How to contribute
          </a>
        </div>
        <div className="mx-auto mt-8 flex h-12 w-fit items-center gap-1 rounded-md border border-white/10 bg-term-bg pr-1.5 pl-4 font-mono text-sm text-term-fg [color-scheme:dark]">
          <span aria-hidden className="text-term-accent">
            $
          </span>
          <span className="mr-2">npx namewire</span>
          <CopyButton value="npx namewire" label="Copy command" />
        </div>
        {downloads ? (
          <p className="mt-4 text-sm text-fg-subtle">
            <a href={CORE_NPM_URL} title={DOWNLOADS_NOTE} className="underline-offset-4 hover:underline">
              <span className="font-mono tabular-nums">{downloads.toLocaleString('en-US')}</span> downloads on
              npm
            </a>
          </p>
        ) : null}
      </div>
    </section>
  )
}
