import { ImageResponse } from 'next/og'

/** The planet mark, white on a black square, rasterised at `px` (home-screen and install icons). */
export function appIcon(px: number) {
  const k = px / 180
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#000',
      }}
    >
      {/* biome-ignore lint/a11y/noSvgWithoutTitle: rasterised into a PNG by next/og; the image alt describes it */}
      <svg width={124 * k} height={77 * k} viewBox="0 0 26.9 16.6" style={{ overflow: 'visible' }}>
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
    </div>,
    { width: px, height: px },
  )
}
