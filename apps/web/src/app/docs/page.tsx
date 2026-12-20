import type { Metadata } from 'next'
import { TOC } from '@/features/docs/data'
import { DocsContent } from '@/features/docs/docs'
import { DocsToc } from '@/features/docs/toc'

export const metadata: Metadata = {
  title: 'Docs',
  description:
    'Install namewire, connect your first domain, and every CLI command, flag, provider, MCP tool and error code in detail.',
  alternates: { canonical: '/docs' },
  openGraph: {
    type: 'website',
    siteName: 'namewire',
    locale: 'en_US',
    url: '/docs',
    title: 'Docs',
    description:
      'Install namewire, connect your first domain, and every CLI command, flag, provider, MCP tool and error code in detail.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Docs',
    description:
      'Install namewire, connect your first domain, and every CLI command, flag, provider, MCP tool and error code in detail.',
  },
}

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-[calc(var(--bar-space)+3rem)] pb-24 sm:pt-[calc(var(--bar-space)+4rem)]">
      <header className="max-w-[70ch]">
        <p className="text-sm text-fg-subtle">Documentation</p>
        <h1 className="mt-3 text-display font-medium">Point any domain at any site</h1>
        <p className="mt-4 text-lg text-fg-muted">
          Everything about the namewire CLI, the MCP server and the web app: how to install it, what each
          command and flag does, and what to do when something goes wrong.
        </p>
        <p className="mt-3 text-fg-muted">
          namewire is open source and community-built.{' '}
          <a
            href="#contribute"
            className="text-fg underline decoration-border-strong underline-offset-4 hover:decoration-fg"
          >
            Help add your provider or platform
          </a>
          .
        </p>
      </header>
      <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-14">
        <aside className="max-lg:hidden">
          <DocsToc items={TOC} variant="sidebar" />
        </aside>
        <div className="min-w-0">
          <DocsToc items={TOC} variant="menu" />
          <div className="mt-10 lg:mt-0">
            <DocsContent />
          </div>
        </div>
      </div>
    </div>
  )
}
