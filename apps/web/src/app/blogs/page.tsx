import type { Metadata } from 'next'
import Link from 'next/link'
import { POSTS } from '@/features/blog/posts'

export const metadata: Metadata = {
  title: 'Guides',
  description: 'Step-by-step guides for connecting a domain to the place your site runs.',
  alternates: { canonical: '/blogs' },
}

export default function BlogsPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 pt-[calc(var(--bar-space)+3rem)] pb-24 sm:pt-[calc(var(--bar-space)+4rem)]">
      <p className="text-sm text-fg-subtle">Guides</p>
      <h1 className="mt-3 text-display font-medium">Connect your domain, step by step</h1>
      <ul className="mt-12 grid gap-4">
        {POSTS.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/blogs/${p.slug}`}
              className="block rounded-lg border border-border bg-surface p-6 transition-colors hover:border-border-strong"
            >
              <time dateTime={p.date} className="font-mono text-xs text-fg-subtle">
                {p.date}
              </time>
              <h2 className="mt-2 text-xl font-medium">{p.title}</h2>
              <p className="mt-2 text-fg-muted">{p.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
