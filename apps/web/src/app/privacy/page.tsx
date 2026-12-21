import type { Metadata } from 'next'
import Link from 'next/link'
import { A, C, H2, P, Ul } from '@/features/blog/prose'
import { LEGAL_UPDATED, REPO_URL } from '@/lib/site'

const description =
  'What namewire stores, why, where it lives and how to remove it. No ads, no tracking cookies, nothing sold.'

export const metadata: Metadata = {
  title: 'Privacy policy',
  description,
  alternates: { canonical: '/privacy' },
  openGraph: { url: '/privacy', title: 'Privacy policy', description },
  twitter: { card: 'summary_large_image', title: 'Privacy policy', description },
}

/** Written from what the code stores (db/schema.sql, the auth setup, localStorage keys). Keep it in step. */
export default function Privacy() {
  return (
    <article className="mx-auto max-w-3xl px-5 pt-[calc(var(--bar-space)+3rem)] pb-24 sm:pt-[calc(var(--bar-space)+4rem)]">
      <p className="text-sm text-fg-subtle">
        Last updated <time dateTime={LEGAL_UPDATED}>{LEGAL_UPDATED}</time>
      </p>
      <h1 className="mt-3 text-display font-medium">Privacy policy</h1>
      <p className="mt-4 text-lg text-fg-muted">
        namewire keeps only what it needs to connect your domain, and nothing to sell or advertise with. This
        page covers the website and web app at this address. The CLI and MCP server run on your own computer
        and keep your keys there.
      </p>

      <H2>Browsing the site</H2>
      <P>Reading the site, the docs and the guides needs no account, and we don’t set tracking cookies.</P>
      <Ul>
        <li>
          <strong className="text-fg">Page views.</strong> We use Vercel Web Analytics, which counts visits
          without cookies and without building a profile of you. We see totals such as pages, countries and
          browsers, not who you are.
        </li>
        <li>
          <strong className="text-fg">Your preferences.</strong> Your colour theme and whether you hid the
          Wire helper are saved in your own browser (local storage). They never reach our servers.
        </li>
        <li>
          <strong className="text-fg">Domain checks.</strong> When you type a domain, we look it up in the
          public registry (RDAP) to see who it’s registered with. We don’t store what you typed.
        </li>
        <li>
          <strong className="text-fg">Server logs.</strong> Our host, Vercel, keeps short-lived request logs
          (such as IP address and page) to run and protect the service.
        </li>
      </Ul>

      <H2>Using the web app</H2>
      <P>To connect a domain in the browser you sign in. We then store:</P>
      <Ul>
        <li>
          <strong className="text-fg">Your account.</strong> Your email address, and your name and picture if
          you sign in with Google. We use them only to sign you in and keep your settings.
        </li>
        <li>
          <strong className="text-fg">The keys you link.</strong> Access keys for your domain company or
          hosting platform, encrypted (AES-256-GCM, with a key derived for you alone). They are used only for
          changes you approve, are never shown again, and never leave our server except to reach the company
          they belong to.
        </li>
        <li>
          <strong className="text-fg">Your plans and history.</strong> The changes you were shown, which
          records namewire manages for you, and a snapshot of your settings before each change so it can be
          undone.
        </li>
        <li>
          <strong className="text-fg">An anonymous count.</strong> When a connect finishes we add one to a
          public tally of how many domains were connected, and from where (web, CLI or MCP). It holds no user
          and no domain.
        </li>
      </Ul>

      <H2>Cookies</H2>
      <P>
        The only cookie is the sign-in cookie, set when you sign in, so the app knows it’s you. It’s strictly
        necessary for the web app to work, which is why there is no cookie banner. There are no advertising or
        tracking cookies.
      </P>

      <H2>Who else handles your data</H2>
      <P>We don’t sell or share your data. These services process it on our behalf to run namewire:</P>
      <Ul>
        <li>Vercel: hosting, request logs and cookieless analytics.</li>
        <li>Neon: the database, and the sign-in service (including sending your one-time sign-in code).</li>
        <li>Google: only if you choose to sign in with Google.</li>
        <li>
          The domain and hosting companies you link: namewire talks to them with your key, only to read your
          settings and make the changes you approve.
        </li>
      </Ul>

      <H2>Keeping and removing your data</H2>
      <P>
        We keep your data while you use the web app. You can remove any linked key at any time from{' '}
        <Link href="/connections" className="text-fg underline decoration-border-strong underline-offset-4">
          Your linked accounts
        </Link>
        ; also revoke it on the company’s own site to cut it off completely. To get a copy of your data, or to
        delete your account and everything stored with it, contact us as described on the{' '}
        <Link href="/contact" className="text-fg underline decoration-border-strong underline-offset-4">
          contact page
        </Link>
        . Depending on where you live (for example under the GDPR or CCPA), you may have further rights to
        access, correct or delete your data, or to complain to your data protection authority.
      </P>

      <H2>Changes and questions</H2>
      <P>
        If this policy changes, we update the date at the top. namewire is open source, so you can check
        exactly what is stored in <C>apps/web/db/schema.sql</C> in the <A href={REPO_URL}>source code</A>.
        Questions are welcome on the{' '}
        <Link href="/contact" className="text-fg underline decoration-border-strong underline-offset-4">
          contact page
        </Link>
        .
      </P>
    </article>
  )
}
