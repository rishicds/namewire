import { ArrowUpRight } from 'lucide-react'
import type { Metadata } from 'next'
import { CONTACT } from '@/lib/site'

const description = 'Get help connecting a domain, report a bug, or reach the maintainer of namewire.'

export const metadata: Metadata = {
  title: 'Contact',
  description,
  alternates: { canonical: '/contact' },
  openGraph: { url: '/contact', title: 'Contact', description },
  twitter: { card: 'summary_large_image', title: 'Contact', description },
}

const WAYS = [
  {
    title: 'Ask a question',
    body: 'Stuck connecting a domain, or not sure namewire fits? Ask in public so the answer helps the next person too.',
    href: CONTACT.discussions,
    cta: 'Open discussions',
  },
  {
    title: 'Report a bug',
    body: 'Something didn’t work as the plan said? Tell us what you tried and what you saw. Leave out keys and anything private.',
    href: CONTACT.issues,
    cta: 'Open an issue',
  },
  {
    title: 'Report a security problem',
    body: 'Found a way to change a domain without approval, or to read stored keys? Report it privately; we reply within 2 working days.',
    href: CONTACT.security,
    cta: 'Report privately',
  },
  {
    title: 'Reach the maintainer',
    body: 'For privacy requests, such as a copy or deletion of your data, or anything that shouldn’t be public.',
    href: CONTACT.maintainer,
    cta: 'rishipaul.com',
  },
] as const

export default function Contact() {
  return (
    <div className="mx-auto max-w-3xl px-5 pt-[calc(var(--bar-space)+3rem)] pb-24 sm:pt-[calc(var(--bar-space)+4rem)]">
      <h1 className="text-display font-medium">Contact</h1>
      <p className="mt-4 text-lg text-fg-muted">
        namewire is open source and built in the open. Pick the way that fits; a person reads every one.
      </p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2">
        {WAYS.map((w) => (
          <li key={w.title} className="grid content-start gap-2 rounded-xl border border-border p-5">
            <h2 className="text-lg font-medium">{w.title}</h2>
            <p className="text-sm leading-6 text-fg-muted">{w.body}</p>
            <a
              href={w.href}
              className="mt-2 inline-flex min-h-11 w-fit items-center gap-1 text-sm text-fg underline decoration-border-strong underline-offset-4 hover:decoration-fg"
            >
              {w.cta} <ArrowUpRight aria-hidden className="size-4" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
