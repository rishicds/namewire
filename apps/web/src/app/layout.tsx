import { GeistMono } from 'geist/font/mono'
import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import type { ReactNode } from 'react'
import { DEFAULT_THEME, themeScript } from '@/design-system/theme'
import { introHeadScript } from '@/features/landing/intro'
import { SiteFooter } from '@/features/site/footer'
import { SiteHeader } from '@/features/site/header'
import { SmoothScroll } from '@/features/site/smooth-scroll'
import './globals.css'

// Inter v4 with its optical-size axis; elements set `opsz` themselves. `block` so the hero's
// masked headline never reveals a fallback font.
const inter = Inter({ subsets: ['latin'], axes: ['opsz'], display: 'block', variable: '--font-inter' })

export const metadata: Metadata = {
  metadataBase: new URL('https://namewire.app'),
  title: { default: 'namewire: point any domain at any site', template: '%s · namewire' },
  description:
    'Connect any domain to any website. Every change is shown to you first, and nothing moves until you say yes. A guided web app, a free CLI and an MCP server.',
  openGraph: { title: 'namewire', description: 'Point any domain at any site. One yes.', type: 'website' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#000000',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-theme={DEFAULT_THEME}
      className={`${inter.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Before first paint: the saved mode + accent (no flash), and the hero intro. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, build-time theme script (no user input) */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, build-time intro script (no user input) */}
        <script dangerouslySetInnerHTML={{ __html: introHeadScript }} />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
        <SmoothScroll />
      </body>
    </html>
  )
}
