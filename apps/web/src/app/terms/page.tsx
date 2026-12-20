import type { Metadata } from 'next'
import Link from 'next/link'
import { A, H2, P, Ul } from '@/features/blog/prose'
import { LEGAL_UPDATED, REPO_URL } from '@/lib/site'

const description =
  'The terms for using the namewire website and web app: you approve every change, it’s free, and it comes with no warranty.'

export const metadata: Metadata = {
  title: 'Terms of use',
  description,
  alternates: { canonical: '/terms' },
  openGraph: { url: '/terms', title: 'Terms of use', description },
  twitter: { card: 'summary_large_image', title: 'Terms of use', description },
}

export default function Terms() {
  return (
    <article className="mx-auto max-w-3xl px-5 pt-[calc(var(--bar-space)+3rem)] pb-24 sm:pt-[calc(var(--bar-space)+4rem)]">
      <p className="text-sm text-fg-subtle">
        Last updated <time dateTime={LEGAL_UPDATED}>{LEGAL_UPDATED}</time>
      </p>
      <h1 className="mt-3 text-display font-medium">Terms of use</h1>
      <p className="mt-4 text-lg text-fg-muted">
        By using the namewire website or web app you agree to these terms. They’re short on purpose.
      </p>

      <H2>What namewire does</H2>
      <P>
        namewire connects a domain you control to a website you run. Before anything changes, it shows you a
        plan of every change, and nothing is written until you approve it. The service is free.
      </P>

      <H2>Your part</H2>
      <Ul>
        <li>Only connect domains and link accounts you own or are allowed to manage.</li>
        <li>Read each plan before you approve it. Approving a plan tells namewire to make those changes.</li>
        <li>Keep your sign-in and the keys you link safe, and revoke a key if you think it leaked.</li>
        <li>
          Don’t use namewire to break the law, to harm other people’s domains or sites, or to overload or
          attack the service.
        </li>
      </Ul>

      <H2>The software</H2>
      <P>
        namewire is open source under the <A href={`${REPO_URL}/blob/main/LICENSE`}>MIT license</A>. The CLI,
        MCP server and code are covered by that license. These terms cover the hosted website and web app.
      </P>

      <H2>No warranty</H2>
      <P>
        namewire is provided “as is”, without warranty of any kind. Domain settings take time to spread across
        the internet, and the companies namewire talks to can change or fail. We work hard to keep your site
        up (plans you approve, undo snapshots, and only touching records namewire manages), but we can’t
        promise the service will always be available or free of mistakes.
      </P>

      <H2>Limitation of liability</H2>
      <P>
        To the fullest extent the law allows, the namewire maintainers and contributors are not liable for any
        indirect or consequential loss, such as downtime, lost revenue or lost data, arising from your use of
        the service. Nothing in these terms limits liability that can’t be limited by law.
      </P>

      <H2>Ending use</H2>
      <P>
        You can stop using namewire at any time and remove your linked keys from{' '}
        <Link href="/connections" className="text-fg underline decoration-border-strong underline-offset-4">
          Your linked accounts
        </Link>
        . We may suspend access that breaks these terms or puts the service or other people at risk.
      </P>

      <H2>Trademarks</H2>
      <P>
        Registrar and platform names are trademarks of their owners. namewire is not affiliated with or
        endorsed by them.
      </P>

      <H2>Changes</H2>
      <P>
        If these terms change, we update the date at the top. How we handle your data is covered in the{' '}
        <Link href="/privacy" className="text-fg underline decoration-border-strong underline-offset-4">
          privacy policy
        </Link>
        . Questions go to the{' '}
        <Link href="/contact" className="text-fg underline decoration-border-strong underline-offset-4">
          contact page
        </Link>
        .
      </P>
    </article>
  )
}
