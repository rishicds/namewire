import { Star } from 'lucide-react'
import { buttonStyles, cn } from '@/design-system'
import { formatStars, getStarCount, REPO_URL } from '@/lib/site'
import { GitHubMark } from './github-mark'

/**
 * "Star on GitHub" with the live count. The count is fetched server-side and revalidated
 * hourly; when the GitHub API fails, the number is simply not shown.
 */
export async function StarButton({ size = 'sm', className }: { size?: 'sm' | 'lg'; className?: string }) {
  const stars = await getStarCount()
  return (
    <a
      href={REPO_URL}
      className={buttonStyles({
        variant: 'outline',
        size,
        className: cn('group/star gap-0 overflow-hidden p-0', className),
      })}
    >
      <span className={cn('inline-flex items-center gap-2', size === 'lg' ? 'px-5' : 'px-3')}>
        <GitHubMark className="size-4" />
        <Star
          aria-hidden
          className="text-warning transition-transform duration-(--duration-base) ease-(--ease-spring) group-hover/star:scale-125 group-hover/star:fill-current motion-reduce:group-hover/star:scale-100"
        />
        <span>Star{size === 'lg' ? ' on GitHub' : <span className="max-sm:sr-only"> on GitHub</span>}</span>
      </span>
      {stars !== null ? (
        <span
          className={cn(
            'flex h-full items-center border-l border-border-strong bg-surface-2 font-mono tabular-nums',
            size === 'lg' ? 'px-4' : 'px-2.5',
          )}
        >
          <span className="sr-only">, </span>
          {formatStars(stars)}
          <span className="sr-only"> stars</span>
        </span>
      ) : null}
    </a>
  )
}
