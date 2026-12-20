import { Star } from 'lucide-react'
import { formatStars, getStarCount, REPO_URL } from '@/lib/site'

/**
 * "Star on GitHub" with the live count. The count is fetched server-side and revalidated
 * hourly; when the GitHub API fails, the number is simply not shown. The caller supplies the
 * look (the header's ghost button, or a design-system button).
 */
export async function StarButton({
  className,
  countClassName,
  iconClassName,
}: {
  className?: string
  countClassName?: string
  /** Shows a star before the label. */
  iconClassName?: string
}) {
  const stars = await getStarCount()
  return (
    <a href={REPO_URL} className={className}>
      {iconClassName ? <Star aria-hidden className={iconClassName} /> : null}
      Star on GitHub
      {stars !== null ? (
        <span className={countClassName}>
          <span className="sr-only">, </span>
          {formatStars(stars)}
          <span className="sr-only"> stars</span>
        </span>
      ) : null}
    </a>
  )
}
