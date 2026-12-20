import type { Metadata } from 'next'
import Link from 'next/link'
import { buttonStyles, CodeBlock } from '@/design-system'
import { postBySlug } from '@/features/blog/posts'
import { A, C, H2, P, Steps } from '@/features/blog/prose'

const post = postBySlug('godaddy-railway-root-domain') as NonNullable<ReturnType<typeof postBySlug>>
const url = `/blogs/${post.slug}`

export const metadata: Metadata = {
  title: post.title,
  description: post.description,
  alternates: { canonical: url },
  openGraph: {
    type: 'article',
    url,
    title: post.title,
    description: post.description,
    publishedTime: post.date,
  },
  twitter: { card: 'summary_large_image', title: post.title, description: post.description },
}

export default function Post() {
  return (
    <article className="mx-auto max-w-3xl px-5 pt-[calc(var(--bar-space)+3rem)] pb-24 sm:pt-[calc(var(--bar-space)+4rem)]">
      <p className="text-sm text-fg-subtle">
        <Link href="/blogs" className="hover:text-fg">
          Guides
        </Link>{' '}
        · <time dateTime={post.date}>{post.date}</time>
      </p>
      <h1 className="mt-3 text-display font-medium">{post.title}</h1>
      <p className="mt-4 text-lg text-fg-muted">
        You bought <C>yourdomain.com</C> at GoDaddy, your app runs on Railway, and <C>www</C> works but the
        root domain won’t. Here is why, and how to fix it.
      </p>

      <H2>Why the root domain won’t point at Railway</H2>
      <P>
        Railway gives every custom domain its own address, like <C>g05ns7.up.railway.app</C>, and asks for a
        CNAME record pointing at it. It doesn’t publish a fixed IP address you could use instead.
      </P>
      <P>
        A CNAME is fine for <C>www.yourdomain.com</C>. But the root, <C>yourdomain.com</C> itself, can’t hold
        a CNAME: it already has records the domain needs to work. Some DNS hosts get around this with “CNAME
        flattening” or an ALIAS record. GoDaddy has neither, so GoDaddy refuses the record and Railway keeps
        waiting.
      </P>
      <P>There are two fixes that work.</P>

      <H2>Fix 1: use www, and forward the root to it</H2>
      <P>Keep DNS at GoDaddy. Your site lives at www, and anyone who types the root is sent there.</P>
      <Steps>
        <li>
          In Railway, open your service → <strong className="text-fg">Settings → Networking</strong> and add{' '}
          <C>www.yourdomain.com</C> as a custom domain. Railway shows a CNAME and a TXT record.
        </li>
        <li>
          In GoDaddy, open the domain → <strong className="text-fg">DNS</strong>. Add the CNAME with name{' '}
          <C>www</C> and Railway’s value, and the TXT record exactly as Railway shows it. If a <C>www</C>{' '}
          record is already there, edit it instead of adding a second one.
        </li>
        <li>
          Still in GoDaddy, open <strong className="text-fg">Forwarding</strong> and forward{' '}
          <C>yourdomain.com</C> to <C>https://www.yourdomain.com</C>. Choose{' '}
          <strong className="text-fg">Permanent (301)</strong>, not masking.
        </li>
        <li>Wait for Railway to show the domain as active. That usually takes a few minutes.</li>
      </Steps>
      <P>
        GoDaddy takes over the root’s own A record while forwarding is on, so don’t try to edit it. Once it
        works, check that <C>https://yourdomain.com</C> (with https) also lands on www. GoDaddy says it serves
        forwarding over HTTPS automatically, but it’s worth a look.
      </P>

      <H2>Fix 2: move DNS to Cloudflare</H2>
      <P>
        Cloudflare flattens a CNAME at the root, so the root itself can point at Railway, with no forward. You
        keep the domain at GoDaddy and only change its nameservers: add the domain to a free Cloudflare
        account, then paste Cloudflare’s two nameservers into GoDaddy under{' '}
        <strong className="text-fg">DNS → Nameservers</strong>. Copy any email records over first, or your
        email stops working when you switch. It can take a few hours to take effect.
      </P>

      <H2>Or do fix 1 in one command</H2>
      <P>
        namewire does fix 1 for you. It adds <C>www</C> to your Railway project, writes the records at
        GoDaddy, and turns on the forward. You see every change first, and nothing happens until you say yes.
      </P>
      <CodeBlock
        code={
          'npx namewire login godaddy\nnpx namewire login railway\nnpx namewire connect --domain yourdomain.com'
        }
        label="terminal"
        prompt
        className="mt-6"
      />
      <P>
        For GoDaddy you need a{' '}
        <A href="https://developer.godaddy.com/personal-access-token">Personal Access Token</A> with{' '}
        <C>domains.domain:read</C>, <C>domains.dns:update</C> and <C>domains.domain:update</C>, plus your
        customer number (click your name in GoDaddy). Railway needs an{' '}
        <A href="https://railway.com/account/tokens">account token</A>. Keys stay in your computer’s keychain.
      </P>
      <P>
        Railway only names its record once the domain is added, so namewire shows two short plans: the first
        adds www to your project, the second writes the records and forwards the root. Changed your mind?{' '}
        <C>namewire undo</C> puts everything back, the old forward included.
      </P>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link href="/docs" className={buttonStyles({})}>
          Read the docs
        </Link>
        <Link href="/connect" className={buttonStyles({ variant: 'outline' })}>
          Connect in your browser
        </Link>
      </div>
    </article>
  )
}
