import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

/** Social share card (Open Graph / X): the Orbit look drawn in code, so it never depends on a remote asset. */
export const SHARE_SIZE = { width: 1200, height: 630 }

const font = (file: string) => readFile(join(process.cwd(), 'node_modules/geist/dist/fonts', file))

export async function shareImage({ title, subtitle }: { title: string; subtitle: string }) {
  const [regular, semibold, mono] = await Promise.all([
    font('geist-sans/Geist-Regular.ttf'),
    font('geist-sans/Geist-SemiBold.ttf'),
    font('geist-mono/GeistMono-Regular.ttf'),
  ])

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        background: '#000',
        color: '#fff',
        fontFamily: 'Geist',
        overflow: 'hidden',
      }}
    >
      {/* The artwork's world: mint flame glow behind a dark ringed planet, violet clouds below. */}
      <div
        style={{
          position: 'absolute',
          right: -120,
          bottom: -260,
          width: 760,
          height: 760,
          borderRadius: 9999,
          background:
            'radial-gradient(circle, rgba(140,240,200,0.55) 0%, rgba(140,240,200,0.12) 45%, rgba(0,0,0,0) 70%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -200,
          bottom: -380,
          width: 900,
          height: 600,
          borderRadius: 9999,
          background:
            'radial-gradient(circle, rgba(124,92,255,0.55) 0%, rgba(124,92,255,0.15) 50%, rgba(0,0,0,0) 72%)',
        }}
      />
      {/* biome-ignore lint/a11y/noSvgWithoutTitle: rasterised into a PNG by next/og; the image alt describes it */}
      <svg
        width="520"
        height="520"
        viewBox="0 0 520 520"
        style={{ position: 'absolute', right: 20, bottom: -150 }}
      >
        <ellipse
          cx="260"
          cy="260"
          rx="250"
          ry="58"
          transform="rotate(-18 260 260)"
          fill="none"
          stroke="#b9f5dd"
          strokeOpacity="0.55"
          strokeWidth="6"
        />
        <circle cx="260" cy="260" r="168" fill="#1b1530" />
        <circle cx="210" cy="210" r="26" fill="#2a2246" />
        <circle cx="300" cy="300" r="18" fill="#2a2246" />
        <circle cx="320" cy="200" r="11" fill="#2a2246" />
        {/* Front half of the ring, drawn over the planet: the lower arc between the major-axis ends. */}
        <path d="M 22.2 337.3 A 250 58 -18 0 0 497.8 182.7" fill="none" stroke="#b9f5dd" strokeWidth="6" />
      </svg>

      <div style={{ display: 'flex', flexDirection: 'column', padding: '64px 72px', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34, fontWeight: 600 }}>
          {/* biome-ignore lint/a11y/noSvgWithoutTitle: rasterised into a PNG by next/og; the image alt describes it */}
          <svg width="54" height="34" viewBox="0 0 26.9 16.6" style={{ overflow: 'visible' }}>
            <ellipse
              cx="13.25"
              cy="8.4"
              rx="13.2"
              ry="2.9"
              transform="rotate(-25 13.25 8.4)"
              fill="none"
              stroke="#fff"
              strokeWidth="1.25"
            />
            <circle cx="13.25" cy="8.4" r="8.8" fill="#000" />
            <circle cx="13.25" cy="8.4" r="8.1" fill="#fff" />
            <ellipse
              cx="13.25"
              cy="8.4"
              rx="13.2"
              ry="2.9"
              transform="rotate(-25 13.25 8.4)"
              fill="none"
              stroke="#000"
              strokeWidth="0.9"
              strokeDasharray="28.2 28.2"
            />
            <ellipse
              cx="13.25"
              cy="8.4"
              rx="13.2"
              ry="2.9"
              transform="rotate(-25 13.25 8.4)"
              fill="none"
              stroke="#fff"
              strokeWidth="1.25"
              strokeDasharray="28.2 28.2"
            />
          </svg>
          namewire
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 92,
            maxWidth: 760,
            fontSize: 76,
            fontWeight: 600,
            lineHeight: 1.04,
            letterSpacing: -2,
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 26,
            maxWidth: 640,
            fontSize: 30,
            lineHeight: 1.35,
            color: 'rgba(255,255,255,0.6)',
          }}
        >
          {subtitle}
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: 'auto',
            alignSelf: 'flex-start',
            padding: '12px 20px',
            borderRadius: 12,
            border: '1px solid rgba(255,255,255,0.22)',
            background: 'rgba(255,255,255,0.08)',
            fontFamily: 'Geist Mono',
            fontSize: 26,
          }}
        >
          npx namewire connect
        </div>
      </div>
    </div>,
    {
      ...SHARE_SIZE,
      fonts: [
        { name: 'Geist', data: regular, weight: 400, style: 'normal' },
        { name: 'Geist', data: semibold, weight: 600, style: 'normal' },
        { name: 'Geist Mono', data: mono, weight: 400, style: 'normal' },
      ],
    },
  )
}
