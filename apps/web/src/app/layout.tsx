import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import type { Metadata, Viewport } from 'next'
import { Instrument_Serif } from 'next/font/google'
import type { ReactNode } from 'react'
import { DEFAULT_THEME, themeScript } from '@/design-system/theme'
import { SiteFooter } from '@/features/site/footer'
import { SiteHeader } from '@/features/site/header'
import './globals.css'

const serif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument-serif',
})

export const metadata: Metadata = {
  metadataBase: new URL('https://namewire.app'),
  title: { default: 'namewire: point any domain at any site', template: '%s · namewire' },
  description:
    'Connect any domain to any website in one confirmation. A guided web app for people who have never heard of DNS, plus a free CLI and MCP server for developers.',
  openGraph: { title: 'namewire', description: 'Point any domain at any site. One yes.', type: 'website' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0c0f' },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-theme={DEFAULT_THEME}
      className={`${GeistSans.variable} ${GeistMono.variable} ${serif.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies the saved mode + accent before first paint (no flash). See design-system/theme.ts. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static, build-time theme script (no user input) */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  )
}
