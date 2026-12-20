import { Analytics } from '@vercel/analytics/next'
import { GeistMono } from 'geist/font/mono'
import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import type { ReactNode } from 'react'
import { DEFAULT_THEME, themeScript } from '@/design-system/theme'
import { introHeadScript } from '@/features/landing/intro'
import { Cursor } from '@/features/site/cursor'
import { SiteFooter } from '@/features/site/footer'
import { SiteHeader } from '@/features/site/header'
import { SmoothScroll } from '@/features/site/smooth-scroll'
import { StructuredData } from '@/features/site/structured-data'
import { AUTHOR, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site'
import './globals.css'

// Inter v4 with its optical-size axis; elements set `opsz` themselves. `block` so the hero's
// masked headline never reveals a fallback font.
const inter = Inter({ subsets: ['latin'], axes: ['opsz'], display: 'block', variable: '--font-inter' })

// Share images come from the `opengraph-image.tsx` files next to each route.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    'connect domain',
    'custom domain',
    'DNS',
    'point domain to website',
    'Vercel custom domain',
    'Netlify custom domain',
    'Cloudflare DNS',
    'DNS CLI',
    'MCP server',
    'open source',
  ],
  authors: [AUTHOR],
  creator: AUTHOR.name,
  category: 'technology',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: '/',
    locale: 'en_US',
  },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SITE_DESCRIPTION },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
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
        <StructuredData />
        <SmoothScroll />
        <Cursor />
        {/* Cookieless page views; only reports when deployed on Vercel with Web Analytics enabled. */}
        <Analytics />
      </body>
    </html>
  )
}
