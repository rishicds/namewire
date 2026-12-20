'use client'

import { animate, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { type CSSProperties, type Ref, useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/design-system'
import s from './mascot.module.css'

/**
 * What the satellite is doing. `idle` floats and breathes; the rest add a prop or a move:
 * `wave` says hello, `type` sits at a tiny terminal, `shield` holds the safety shield, `star` holds
 * up a star, `celebrate` hops with confetti (a site went live), `lost` dangles an unplugged wire.
 */
export type MascotPose = 'idle' | 'wave' | 'type' | 'shield' | 'star' | 'celebrate' | 'lost'

/** How it feels. Each mood sets the eyes, brows, mouth and body language; changes blend. */
export type MascotMood = 'happy' | 'excited' | 'curious' | 'focused' | 'proud' | 'worried' | 'sleepy' | 'love'

export const MASCOT_MOODS: MascotMood[] = [
  'happy',
  'excited',
  'curious',
  'focused',
  'proud',
  'worried',
  'sleepy',
  'love',
]

/** Faces it pulls on its own (reactions and idle beats), on top of the public moods. */
type Face = MascotMood | 'giggle' | 'dizzy' | 'annoyed' | 'asleep' | 'hold' | 'wink' | 'startled' | 'yawn'

/** The mood a pose has when no `mood` is given. */
const POSE_MOOD: Record<MascotPose, MascotMood> = {
  idle: 'happy',
  wave: 'happy',
  type: 'focused',
  shield: 'proud',
  star: 'proud',
  celebrate: 'excited',
  lost: 'worried',
}

/** What it says when poked, by pose. Outcome words only. */
const LINES: Record<MascotPose, string[]> = {
  idle: [
    'Plan first. Then yes.',
    'Nothing changes until you say yes.',
    'Beep. Everything points the right way.',
  ],
  wave: ['Hi! I connect names to sites.', 'Pick a site, pick a name. I do the wiring.'],
  type: [
    'Same plan in the terminal. Same yes.',
    'Dry run first. Always.',
    'Typing with solar panels is hard.',
  ],
  shield: [
    'I only change what I set up.',
    'Your email keeps working. Promise.',
    'Snapshot saved. Undo is one step away.',
  ],
  star: ['A star helps other people find me.', 'Free, open, and a little bit shiny.'],
  celebrate: ['It’s live!', 'Wired up. Nice one.', 'All lights green.'],
  lost: ['This name isn’t wired to anything.', 'I checked twice. Nothing here.', 'Maybe the link is old?'],
}
const GIGGLE = 'Hehe. That tickles.'
const DIZZY = 'Whoa. Everything’s spinning.'
const ANNOYED = 'Okay. That’s enough pokes.'
const COPIED = 'Copied. Run it when you’re ready.'

const DOZE_AFTER = 20_000
const POKE_CHAIN = 1200
const BEATS = ['look', 'look', 'glance', 'glance', 'stretch', 'yawn', 'spin'] as const

/** Half the planet ring's circumference (rx 62, ry 13), so its front half draws over the planet. */
const HALF_RING = '130.7 130.7'

/** Confetti for `celebrate`: where each piece flies, in figure units. */
const CONFETTI = [
  [56, -4],
  [40, -30],
  [14, -48],
  [-16, -50],
  [-42, -32],
  [-58, -6],
  [-48, 18],
  [48, 16],
  [26, -58],
  [-30, -54],
  [62, -22],
  [-62, -24],
] as const

const SPIRAL =
  'M0 0c.6-.5 1.4.1 1.3.9-.1 1.2-1.5 1.8-2.5 1.3C-2.6 1.6-2.7-.3-1.6-1.3-.2-2.6 2.2-2.4 3.2-.8 4.4 1 3.6 3.6 1.6 4.4'
const HEART =
  'M0 3.6C-3.4 1.4-4.4-.4-4.4-1.8c0-1.5 1.1-2.5 2.4-2.5 1 0 1.6.6 2 1.3.4-.7 1-1.3 2-1.3 1.3 0 2.4 1 2.4 2.5 0 1.4-1 3.2-4.4 5.4z'
const STAR =
  'M0 -7L1.82 -2.51L6.66 -2.16L2.95 .96L4.11 5.66L0 3.1L-4.11 5.66L-2.95 .96L-6.66 -2.16L-1.82 -2.51Z'
const SHELL = 'M-24 -6C-24 -18-15-24 0-24S24-18 24-6L23 10C22.6 18 18 22 10 22H-10C-18 22-22.6 18-23 10Z'
const VISOR = 'M-18 -7C-18 -14-14-17-7-17H7C14 -17 18-14 18-7V3C18 8.5 14.5 11 9 11H-9C-14.5 11-18 8.5-18 3Z'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (v: number, n: number) => Math.max(-n, Math.min(n, v))

/** A one-shot squash and stretch, anchored at the feet. Transforms only. */
const SQUASH = {
  poke: [
    [
      { transform: 'none' },
      { transform: 'scale(1.16, 0.82)', offset: 0.14 },
      { transform: 'translateY(-4px) scale(0.9, 1.12)', offset: 0.38 },
      { transform: 'scale(1.05, 0.95)', offset: 0.62 },
      { transform: 'scale(0.98, 1.02)', offset: 0.82 },
      { transform: 'none' },
    ],
    600,
  ],
  wobble: [
    [
      { transform: 'none' },
      { transform: 'rotate(-12deg) scale(1.05, 0.95)', offset: 0.18 },
      { transform: 'rotate(10deg)', offset: 0.42 },
      { transform: 'rotate(-6deg)', offset: 0.64 },
      { transform: 'rotate(3deg)', offset: 0.84 },
      { transform: 'none' },
    ],
    800,
  ],
  huff: [
    [
      { transform: 'none' },
      { transform: 'scale(1.1, 1.08)', offset: 0.3 },
      { transform: 'translateX(-1.5px) scale(1.06)', offset: 0.45 },
      { transform: 'translateX(1.5px) scale(1.05)', offset: 0.6 },
      { transform: 'scale(0.97, 1.03)', offset: 0.8 },
      { transform: 'none' },
    ],
    700,
  ],
  jolt: [
    [
      { transform: 'none' },
      { transform: 'translateY(-10px) scale(0.88, 1.16)', offset: 0.25 },
      { transform: 'translateY(0) scale(1.14, 0.86)', offset: 0.55 },
      { transform: 'scale(0.97, 1.03)', offset: 0.78 },
      { transform: 'none' },
    ],
    700,
  ],
  spin: [
    [
      { transform: 'rotate(0) scale(1, 1)', transformOrigin: '0 0' },
      { transform: 'rotate(-14deg) scale(1.08, 0.9)', transformOrigin: '0 0', offset: 0.2 },
      { transform: 'rotate(380deg) scale(0.94, 1.06)', transformOrigin: '0 0', offset: 0.75 },
      { transform: 'rotate(355deg) scale(1.02, 0.98)', transformOrigin: '0 0', offset: 0.88 },
      { transform: 'rotate(360deg) scale(1, 1)', transformOrigin: '0 0' },
    ],
    1200,
  ],
} satisfies Record<string, [Keyframe[], number]>

/** The physics: the body leans on a spring, and the panels and antenna lag behind it. */
function useRig() {
  const leanTo = useMotionValue(0)
  const lookToX = useMotionValue(0)
  const lookToY = useMotionValue(0)
  const kick = useMotionValue(0)
  const lean = useSpring(leanTo, { stiffness: 170, damping: 14 })
  const lag = useSpring(leanTo, { stiffness: 55, damping: 7 })
  const lookX = useSpring(lookToX, { stiffness: 320, damping: 26 })
  const lookY = useSpring(lookToY, { stiffness: 320, damping: 26 })
  const trail = useTransform(() => (lag.get() - lean.get()) * 1.4)
  const rig = {
    leanTo,
    lookToX,
    lookToY,
    kick,
    lean,
    shift: useTransform(lean, (v) => v * 0.35),
    panelL: useTransform(() => -trail.get() + kick.get() * 0.8),
    panelR: useTransform(() => trail.get() + kick.get() * 0.8),
    antenna: useTransform(() => trail.get() * 1.6 + kick.get()),
    pupilX: useTransform(lookX, (v) => v * 2.4),
    pupilY: useTransform(lookY, (v) => v * 2.2),
    faceX: useTransform(lookX, (v) => v * 1.5),
    faceY: useTransform(lookY, (v) => v * 1),
  }
  return rig
}
type Rig = ReturnType<typeof useRig>

/** Rotation around a point given in the group's own units (SVG's default box, not motion's). */
const pivot = (x: number, y: number) =>
  ({ transformBox: 'view-box', transformOrigin: `${x}px ${y}px` }) as const

function Eye({ side, u, rig }: { side: -1 | 1; u: string; rig: Rig }) {
  return (
    <g transform={`translate(${side * 7.6} -3)`}>
      <g className={s.eye}>
        <g className={s.eyeBall}>
          <ellipse rx="5.6" ry="6.4" className={s.sclera} />
          <g clipPath={`url(#${u}eye)`}>
            <motion.g style={{ x: rig.pupilX, y: rig.pupilY, ...pivot(0, 0) }}>
              <g className={s.pupilMood}>
                <g className={s.pupil}>
                  <circle r="3.5" className={s.iris} />
                  <circle r="2" className={s.pupilCore} />
                  <circle cx="1.25" cy="-1.4" r="1.25" className={s.catch} />
                  <circle cx="-1.15" cy="1.3" r="0.55" className={s.catch} />
                </g>
                <path d={HEART} className={s.heart} />
                <path d={SPIRAL} className={s.spiral} />
              </g>
            </motion.g>
          </g>
        </g>
      </g>
      {/* Lids and brows are mirrored on the right, so one set of numbers reads symmetric. */}
      <g transform={side > 0 ? 'scale(-1 1)' : undefined}>
        <path d="M-9 -24H9V-8Q0 -5.6 -9 -8Z" className={cn(s.lid, side > 0 && s.lidR)} />
        <path d="M-9 14V2Q0 -4 9 2V14Z" className={s.lidLow} />
        <path d="M-4.4 0.6Q0 3.8 4.4 0.6" className={cn(s.shut, side > 0 && s.shutR)} />
        <path d="M-4.2 1.8Q0 -3.4 4.2 1.8" className={s.joy} />
        <g className={s.browWrap}>
          <g transform="translate(0 -10.2)">
            <path d="M-3.8 0.9Q0 -1.5 3.8 0.9" className={cn(s.brow, side > 0 && s.browR)} />
          </g>
        </g>
      </g>
    </g>
  )
}

/** One solar-panel arm, drawn pointing right from its hinge; the left one is mirrored. */
function Arm({ side, u, rig, pose }: { side: -1 | 1; u: string; rig: Rig; pose: MascotPose }) {
  return (
    <g transform={`translate(${side * 23.5} 2)${side < 0 ? ' scale(-1 1)' : ''}`}>
      <motion.g style={{ rotate: side < 0 ? rig.panelL : rig.panelR, ...pivot(0, 0) }}>
        <g className={side < 0 ? s.armL : s.armR}>
          <g className={cn(s.armMove, side < 0 ? s.moveL : s.moveR)}>
            <rect x="0" y="-1.8" width="8.5" height="3.6" rx="1.3" className={s.strut} />
            <rect
              x="7.5"
              y="-8.5"
              width="26"
              height="17"
              rx="3"
              fill={`url(#${u}panel)`}
              className={s.panel}
            />
            <path d="M16.2 -8.5V8.5M24.8 -8.5V8.5M7.5 0H33.5" className={s.panelGrid} />
            <path d="M10 -7H14L11.5 -1.5H7.5Z" className={s.panelGlint} />
            <circle r="3.3" className={s.hinge} />
            {side > 0 && pose === 'star' ? (
              <g transform="translate(43 -1) rotate(12) scale(1.45)">
                <path d={STAR} className={s.star} />
                <path d="M7 -9l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z" className={s.twinkle} />
              </g>
            ) : null}
          </g>
        </g>
      </motion.g>
    </g>
  )
}

/** The character, drawn around its body's centre. Shared by the standalone and scene views. */
function Figure({
  pose,
  u,
  rig,
  hopRef,
  squashRef,
}: {
  pose: MascotPose
  u: string
  rig: Rig
  hopRef: Ref<SVGGElement>
  squashRef: Ref<SVGGElement>
}) {
  return (
    <g ref={hopRef} className={s.hop}>
      <motion.g style={{ rotate: rig.lean, x: rig.shift, ...pivot(0, 14) }}>
        <g className={s.tilt}>
          <g className={s.breathe}>
            <g ref={squashRef} className={s.squash}>
              {pose === 'lost' ? (
                <g className={s.plugSwing} style={pivot(6, 20)}>
                  <path d="M6 20C8 38 26 43 34 33" className={s.cord} />
                  <g transform="rotate(-50 36 31)">
                    <path d="M40 28.5h5M40 33.5h5" className={s.prong} />
                    <rect x="31" y="26.5" width="10" height="9" rx="2.5" className={s.plug} />
                  </g>
                </g>
              ) : null}

              <Arm side={-1} u={u} rig={rig} pose={pose} />
              <Arm side={1} u={u} rig={rig} pose={pose} />

              {/* Antenna: wobbles on its own spring after every move. */}
              <g transform="translate(0 -23)">
                <motion.g style={{ rotate: rig.antenna, ...pivot(0, 0) }}>
                  <g className={s.antMove}>
                    <path d="M0 0C0 -4 -0.8 -8 0 -11.5" className={s.stalk} />
                    <g className={s.glow}>
                      <circle cy="-15" r="8.5" fill={`url(#${u}halo)`} className={s.halo} />
                    </g>
                    <circle cy="-15" r="3.6" className={s.bulb} />
                    <circle cx="-1.2" cy="-16.3" r="1.1" className={s.shine} />
                  </g>
                </motion.g>
                <ellipse rx="4.6" ry="1.9" className={s.collar} />
              </g>

              {/* Thruster: a small flame keeps it afloat. */}
              <g transform="translate(0 21)">
                <g className={s.flame}>
                  <g className={s.flicker}>
                    <path d="M-4.4 4C-4.4 8.5-2.4 13 0 13.5S4.4 8.5 4.4 4Z" className={s.flameOuter} />
                    <path d="M-2 4C-2 7-1 9.2 0 9.4S2 7 2 4Z" className={s.flameCore} />
                  </g>
                </g>
                <path d="M-6.5 -1H6.5L8.5 4.5H-8.5Z" className={s.nozzle} />
              </g>

              {/* Shell: lit from the top left. */}
              <path d={SHELL} fill={`url(#${u}shell)`} className={s.shell} />
              <path
                d="M-19 14C-14 19.5 14 19.5 19 14C18 19 15 21 10 21H-10C-15 21-18 19-19 14Z"
                className={s.under}
              />
              <path d="M-21.5 -9C-21 -17-14 -21.6-4 -21.9" className={s.rim} />
              <ellipse
                cx="-15.5"
                cy="-15.5"
                rx="3.6"
                ry="1.9"
                transform="rotate(-38 -15.5 -15.5)"
                className={s.shine}
              />

              {/* Face screen. Everything on it is clipped to the glass. */}
              <path d={VISOR} className={s.visor} />
              <g clipPath={`url(#${u}visor)`}>
                <motion.g style={{ x: rig.faceX, y: rig.faceY, ...pivot(0, 0) }}>
                  <Eye side={-1} u={u} rig={rig} />
                  <Eye side={1} u={u} rig={rig} />
                  <ellipse cx="-13.4" cy="4.6" rx="2.8" ry="1.6" className={s.cheek} />
                  <ellipse cx="13.4" cy="4.6" rx="2.8" ry="1.6" className={s.cheek} />
                  <g transform="translate(0 6.6)">
                    <path d="M-4.6 -0.8Q0 4.2 4.6 -0.8Q0 1.8 -4.6 -0.8Z" className={s.mSmile} />
                    <g className={s.mOpen}>
                      <path d="M-4.8 -1H4.8C4.8 3 2.6 5 0 5S-4.8 3-4.8 -1Z" />
                      <path
                        d="M-2.8 4.3C-2.2 2.4 2.2 2.4 2.8 4.3 1.6 4.9-1.6 4.9-2.8 4.3Z"
                        className={s.tongue}
                      />
                    </g>
                    <ellipse cy="1.4" rx="2.2" ry="2.6" className={s.mOh} />
                    <path d="M-4.4 1q1.1-1.5 2.2 0t2.2 0 2.2 0 2.2 0" className={s.mWave} />
                    <path d="M1.6 0.5h2.4c0 2.6-2.4 2.6-2.4 0Z" className={s.mTongue} />
                  </g>
                </motion.g>
                <path d={VISOR} fill={`url(#${u}glass)`} />
              </g>
              <path d="M-13.5 -13.5C-10.5 -15-7-15.3-3-15.3" className={s.sheen} />
              <path d={VISOR} className={s.bezel} />

              {pose === 'shield' ? (
                <g transform="translate(19 4)">
                  <path
                    d="M0 0L10 3.5V10.5C10 16.5 5.5 20 0 22.5-5.5 20-10 16.5-10 10.5V3.5Z"
                    className={s.shield}
                  />
                  <path d="M-4.4 11l3 3 5.6-5.6" className={s.check} />
                  <path d="M-7 5.5V9" className={s.propShine} />
                </g>
              ) : null}
              {pose === 'type' ? (
                <g>
                  <rect x="-17" y="12" width="34" height="16" rx="2.5" className={s.screen} />
                  <path d="M-12.5 17.5h3M-7.5 17.5h9M-12.5 22.5h5" className={s.screenText} />
                  <path d="M-5 22.5h3" className={s.caret} />
                  <path d="M-22 28H22L19 32H-19Z" className={s.laptop} />
                </g>
              ) : null}
            </g>
          </g>
        </g>
      </motion.g>

      {/* Particles stay outside the squash, so they don't stretch with the body. */}
      <g className={s.zzz}>
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${20 + i * 4} ${-30 - i * 5}) scale(${0.8 + i * 0.25})`}>
            <path
              d="M-2 -2h4l-4 4h4"
              className={s.z}
              style={{ animationDelay: `${i * 0.9}s` } as CSSProperties}
            />
          </g>
        ))}
      </g>
      <g transform="translate(14 -40)">
        <path d={HEART} className={s.loveHeart} />
      </g>
      {pose === 'celebrate' ? (
        <g transform="translate(0 -6)">
          {CONFETTI.map(([x, y], i) => (
            <rect
              key={`${x},${y}`}
              x="-1.6"
              y="-1.6"
              width="3.2"
              height={i % 3 ? 3.2 : 6}
              rx={i % 4 ? 1 : 1.6}
              className={cn(s.confetti, i % 2 ? s.mint : s.violet)}
              style={
                { '--dx': `${x}px`, '--dy': `${y}px`, animationDelay: `${(i % 4) * 45}ms` } as CSSProperties
              }
            />
          ))}
        </g>
      ) : null}
    </g>
  )
}

/** Gradients and clips, scoped per instance. Stop colours come from tokens. */
function Defs({ u }: { u: string }) {
  const stop = (offset: string, color: string, opacity = 1) => (
    <stop offset={offset} style={{ stopColor: `var(${color})`, stopOpacity: opacity }} />
  )
  return (
    <defs>
      <radialGradient id={`${u}shell`} cx="0.3" cy="0.2" r="0.95">
        {stop('0', '--bot-shell-hi')}
        {stop('0.42', '--bot-shell')}
        {stop('1', '--bot-shell-lo')}
      </radialGradient>
      <linearGradient id={`${u}glass`} x1="0" y1="0" x2="0" y2="1">
        {stop('0', '--bot-visor-glow', 0)}
        {stop('0.55', '--bot-visor-glow', 0)}
        {stop('1', '--bot-visor-glow', 0.45)}
      </linearGradient>
      <linearGradient id={`${u}panel`} x1="0" y1="0" x2="0.3" y2="1">
        {stop('0', '--bot-panel-hi')}
        {stop('0.5', '--bot-panel')}
        {stop('1', '--bot-visor')}
      </linearGradient>
      <radialGradient id={`${u}planet`} cx="0.32" cy="0.28" r="0.9">
        {stop('0', '--bot-shell-lo')}
        {stop('0.55', '--bot-panel')}
        {stop('1', '--bot-visor')}
      </radialGradient>
      <radialGradient id={`${u}halo`}>
        {stop('0.3', '--bot-glow', 0.9)}
        {stop('1', '--bot-glow', 0)}
      </radialGradient>
      <clipPath id={`${u}visor`}>
        <path d={VISOR} />
      </clipPath>
      <clipPath id={`${u}eye`}>
        <ellipse rx="5.6" ry="6.4" />
      </clipPath>
    </defs>
  )
}

export interface MascotProps {
  pose?: MascotPose
  /** How it feels. Defaults to the pose's own mood (happy, or focused at the terminal, and so on). */
  mood?: MascotMood
  /** Draw the full scene: the satellite plugging its wire into the ringed planet. */
  scene?: boolean
  /** Scene only: light the planet's port once the wire arrives (the wizard holds this until live). */
  connected?: boolean
  /** Something to say now. Pass a new object each time; the same text twice needs a new object. */
  say?: { text: string }
  /** Marks this as the mascot "on stage", so the landing companion steps aside while it's visible. */
  stage?: boolean
  className?: string
  /** Extra classes for the speech bubble (e.g. to align it at the screen edge). */
  bubbleClassName?: string
  /** Replaces the poke: what clicking it does (the companion opens its chat). */
  onClick?: () => void
  /** The button's accessible name. */
  label?: string
  /** Move the mouth as if speaking, without a bubble (the chat's typing indicator). */
  talking?: boolean
  buttonRef?: Ref<HTMLButtonElement>
  /** Extra attributes for the button, e.g. aria-expanded when it opens a panel. */
  buttonProps?: { 'aria-expanded'?: boolean; 'aria-haspopup'?: 'dialog' }
}

/**
 * namewire's mascot: a small satellite with solar-panel arms and a face screen.
 *
 * It breathes, blinks at random, looks around, follows the cursor, and leans toward a hovering
 * pointer. Pokes escalate (giggle, dizzy, mock-annoyed); fast scrolling makes it hold on; selecting
 * text makes it peek; copying a command gets a salute. Left alone for 20 seconds it dozes off.
 * Under reduced motion it holds still, but its face still changes. Its loops run only on screen.
 */
export function Mascot({
  pose = 'idle',
  mood,
  scene = false,
  connected = true,
  say,
  stage = true,
  className,
  bubbleClassName,
  onClick,
  label = 'Poke the namewire satellite',
  talking = false,
  buttonRef,
  buttonProps,
}: MascotProps) {
  const u = `m${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const wrap = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const hopRef = useRef<SVGGElement>(null)
  const squashRef = useRef<SVGGElement>(null)
  const rig = useRig()

  const [active, setActive] = useState(false)
  const [seen, setSeen] = useState(false)
  const [arrived, setArrived] = useState(!scene)
  const [reaction, setReaction] = useState<Face | null>(null)
  const [doze, setDoze] = useState<0 | 1 | 2>(0)
  const [hover, setHover] = useState(false)
  const [line, setLine] = useState('')

  const timers = useRef({ react: 0, line: 0 })
  const pokes = useRef({ chain: 0, last: 0, said: 0 })
  const dozeRef = useRef(doze)
  dozeRef.current = doze
  const busy = useRef(false)
  busy.current = reaction !== null || line !== '' || hover

  const express = (face: Face, ms: number) => {
    setReaction(face)
    clearTimeout(timers.current.react)
    timers.current.react = window.setTimeout(() => setReaction(null), ms)
  }
  const speak = (text: string) => {
    setLine(text)
    clearTimeout(timers.current.line)
    timers.current.line = window.setTimeout(() => setLine(''), 2200 + text.length * 30)
  }
  const squash = (kind: keyof typeof SQUASH, kick = 0) => {
    if (reducedMotion()) return
    const [frames, duration] = SQUASH[kind]
    const target = kind === 'spin' ? hopRef.current : squashRef.current
    target?.animate(frames, { duration, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' })
    if (kick) {
      animate(rig.kick, 0, { type: 'spring', velocity: kick, stiffness: 240, damping: 6, restDelta: 0.05 })
    }
  }

  // Visible and the tab in front? Only then do loops, timers and listeners run.
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    let visible = false
    const update = () => setActive(visible && !document.hidden)
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting
        if (visible) setSeen(true)
        update()
      },
      { rootMargin: '0px 0px -12% 0px' },
    )
    io.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  useEffect(() => {
    if (scene && seen && reducedMotion()) setArrived(true)
  }, [scene, seen])

  useEffect(
    () => () => {
      clearTimeout(timers.current.react)
      clearTimeout(timers.current.line)
    },
    [],
  )

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `say` object is the trigger; speak only sets state
  useEffect(() => {
    if (say) speak(say.text)
  }, [say])

  const canDoze = mood === undefined && pose !== 'celebrate' && arrived

  // Life: blinks, idle beats, dozing, and the page-wide reactions. Torn down when off screen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: express/speak/squash and the rig's motion values are stable; the rig object itself is not
  useEffect(() => {
    const el = svg.current
    if (!active || !el) return
    const still = reducedMotion()
    const fine = matchMedia('(pointer: fine)').matches
    const pending = new Set<number>()
    const later = (fn: () => void, ms: number) => {
      const t = window.setTimeout(() => {
        pending.delete(t)
        fn()
      }, ms)
      pending.add(t)
      return t
    }
    const { leanTo, lookToX, lookToY } = rig
    let lastMove = 0
    let dozeTimer = 0
    let release = 0
    let homeEyes = 0

    const look = (x: number, y: number) => {
      if (still) return
      lookToX.set(x)
      lookToY.set(y)
    }
    const towards = (x: number, y: number) => {
      const r = el.getBoundingClientRect()
      const dx = x - (r.left + r.width / 2)
      const dy = y - (r.top + r.height * 0.42)
      const k = Math.min(1, Math.hypot(dx, dy) / 220) / (Math.hypot(dx, dy) || 1)
      return [dx * k, dy * k] as const
    }

    const wake = () => {
      clearTimeout(dozeTimer)
      if (canDoze) {
        dozeTimer = later(() => {
          setDoze(1)
          look(0, 0.4)
          dozeTimer = later(() => setDoze(2), 3200)
        }, DOZE_AFTER)
      }
      if (dozeRef.current === 0) return
      const deep = dozeRef.current === 2
      setDoze(0)
      if (deep) {
        express('startled', 900)
        squash('jolt', 420)
      }
    }

    // Blinks: every 1.5–6 s, sometimes twice.
    const blink = () => {
      if (!still && dozeRef.current === 0) {
        el.dataset.blink = ''
        later(() => delete el.dataset.blink, 110)
        if (Math.random() < 0.22) {
          later(() => {
            el.dataset.blink = ''
          }, 240)
          later(() => delete el.dataset.blink, 350)
        }
      }
      later(blink, 1500 + Math.random() * 4500)
    }

    // Idle beats: one every 7–14 s while nobody's interacting.
    let lastBeat = ''
    const setBeat = (name: string, ms: number) => {
      el.dataset.beat = name
      later(() => {
        if (el.dataset.beat === name) delete el.dataset.beat
      }, ms)
    }
    const beat = () => {
      const idle = performance.now() - lastMove > 1500
      if (!still && idle && !busy.current && dozeRef.current === 0 && pose !== 'celebrate') {
        let name: (typeof BEATS)[number]
        do name = BEATS[Math.floor(Math.random() * BEATS.length)] ?? 'look'
        while (name === lastBeat)
        lastBeat = name
        if (name === 'look') {
          const dir = Math.random() < 0.5 ? -1 : 1
          look(dir, -0.2)
          leanTo.set(dir * -3)
          later(() => {
            look(-dir, 0.1)
            leanTo.set(dir * 3)
          }, 900)
          later(() => {
            look(0, 0)
            leanTo.set(0)
          }, 1900)
        } else if (name === 'glance') {
          look(0, 0)
          setBeat('glance', 1000)
        } else if (name === 'stretch') {
          setBeat('stretch', 2000)
          later(() => squash('poke', 160), 900)
        } else if (name === 'yawn') {
          express('yawn', 1900)
          later(() => squash('poke', 200), 1700)
        } else {
          squash('spin', 380)
        }
      }
      later(beat, 7000 + Math.random() * 7000)
    }

    const onMove = (e: PointerEvent) => {
      lastMove = performance.now()
      wake()
      if (!fine || still || e.pointerType === 'touch') return
      const [x, y] = towards(e.clientX, e.clientY)
      look(x, y * 0.9)
      leanTo.set(el.matches(':hover') ? clamp(x * 11, 11) : 0)
      clearTimeout(homeEyes)
      homeEyes = later(() => look(0, 0), 2600)
    }

    // Fast scroll: hold on tight, then spring back.
    let lastY = scrollY
    let lastT = performance.now()
    const onScroll = () => {
      const now = performance.now()
      const v = (scrollY - lastY) / Math.max(1, now - lastT)
      lastY = scrollY
      lastT = now
      wake()
      if (Math.abs(v) < 2.2) return
      express('hold', 900)
      if (!still) leanTo.set(v > 0 ? -9 : 9)
      clearTimeout(release)
      release = later(() => leanTo.set(0), 700)
    }

    // Text selected somewhere: peek at it.
    let peekTimer = 0
    let lastText = ''
    const onSelect = () => {
      clearTimeout(peekTimer)
      peekTimer = later(() => {
        const sel = getSelection()
        const text = sel?.toString().trim() ?? ''
        if (!sel?.rangeCount || !text || text === lastText) return
        lastText = text
        const r = sel.getRangeAt(0).getBoundingClientRect()
        const [x, y] = towards(r.left + r.width / 2, r.top + r.height / 2)
        wake()
        express('curious', 1700)
        setBeat('peek', 1300)
        look(x, y)
        if (!still) leanTo.set(clamp(x * 7, 7))
        later(() => leanTo.set(0), 1500)
      }, 260)
    }

    // A command copied (a copy button, or copying from code): salute.
    let lastCopy = 0
    const onCopy = (e: Event) => {
      const t = e.target as Element | null
      if (e.type === 'click' && !t?.closest?.('[data-cursor="copy"]')) return
      const now = performance.now()
      if (now - lastCopy < 800) return
      lastCopy = now
      wake()
      express('wink', 1700)
      setBeat('salute', 1600)
      speak(COPIED)
    }

    wake()
    later(blink, 1200 + Math.random() * 2000)
    later(beat, 5000 + Math.random() * 4000)
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('pointerdown', wake, { passive: true })
    addEventListener('keydown', wake)
    addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('selectionchange', onSelect)
    document.addEventListener('copy', onCopy)
    document.addEventListener('click', onCopy, true)
    return () => {
      for (const t of pending) clearTimeout(t)
      clearTimeout(dozeTimer)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerdown', wake)
      removeEventListener('keydown', wake)
      removeEventListener('scroll', onScroll)
      document.removeEventListener('selectionchange', onSelect)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('click', onCopy, true)
      delete el.dataset.blink
      delete el.dataset.beat
      leanTo.set(0)
    }
  }, [active, canDoze, pose])

  // Pokes escalate while they keep coming: giggle, then dizzy, then mock-annoyed.
  const poke = () => {
    const p = pokes.current
    const now = performance.now()
    p.chain = now - p.last < POKE_CHAIN ? p.chain + 1 : 1
    p.last = now
    if (doze) setDoze(0)
    if (p.chain >= 6) {
      express('annoyed', 2600)
      if (p.chain === 6) speak(ANNOYED)
      squash('huff', 180)
    } else if (p.chain >= 3) {
      express('dizzy', 2100)
      if (p.chain === 3) speak(DIZZY)
      squash('wobble', 520)
    } else {
      express('giggle', 1000)
      const lines = LINES[pose]
      speak(p.chain === 2 ? GIGGLE : (lines[p.said++ % lines.length] ?? ''))
      squash('poke', 360)
    }
  }

  const face: Face =
    reaction ??
    (doze === 2 ? 'asleep' : doze === 1 ? 'sleepy' : null) ??
    (hover ? 'curious' : null) ??
    (scene && !arrived ? 'focused' : null) ??
    mood ??
    POSE_MOOD[pose]

  const figure = <Figure pose={pose} u={u} rig={rig} hopRef={hopRef} squashRef={squashRef} />

  return (
    <div
      ref={wrap}
      className={cn(s.wrap, className)}
      data-mascot-stage={stage || undefined}
      data-scene={scene || undefined}
    >
      <button
        type="button"
        className={s.hit}
        ref={buttonRef}
        data-cursor="arrow"
        aria-label={label}
        {...buttonProps}
        onClick={onClick ?? poke}
        onPointerEnter={(e) => e.pointerType !== 'touch' && setHover(true)}
        onPointerLeave={() => {
          setHover(false)
          rig.leanTo.set(0)
        }}
      >
        <svg
          ref={svg}
          viewBox={scene ? '0 0 280 180' : '-62 -50 124 92'}
          aria-hidden
          className={s.root}
          data-pose={pose}
          data-face={face}
          data-run={active || undefined}
          data-seen={seen || undefined}
          data-talk={line || talking ? true : undefined}
          data-on={(arrived && connected) || undefined}
        >
          <Defs u={u} />
          {scene ? (
            <>
              {[
                [34, 30],
                [150, 22],
                [262, 40],
                [118, 160],
                [262, 160],
              ].map(([x, y], i) => (
                <circle
                  key={`${x},${y}`}
                  cx={x}
                  cy={y}
                  r={i % 2 ? 1.2 : 1.6}
                  className={s.spark}
                  style={{ ...pivot(x ?? 0, y ?? 0), animationDelay: `${i * 0.7}s` }}
                />
              ))}
              <ellipse cx="216" cy="108" rx="62" ry="13" transform="rotate(-18 216 108)" className={s.ring} />
              <circle cx="216" cy="108" r="40" fill={`url(#${u}planet)`} className={s.planet} />
              <circle cx="203" cy="93" r="6" className={s.crater} />
              <circle cx="231" cy="124" r="4" className={s.crater} />
              <circle cx="228" cy="88" r="3" className={s.crater} />
              {[s.cut, s.ring].map((c) => (
                <ellipse
                  key={c}
                  cx="216"
                  cy="108"
                  rx="62"
                  ry="13"
                  transform="rotate(-18 216 108)"
                  strokeDasharray={HALF_RING}
                  className={c}
                />
              ))}
              <circle cx="177" cy="119" r="9" className={s.portGlow} />
              <circle cx="177" cy="119" r="4.5" className={s.port} />
              {/* The wire starts inside the body, so it stays attached while the satellite moves. */}
              <path
                d="M80 78 C 84 142, 140 152, 172 122"
                pathLength={1}
                className={s.wire}
                onAnimationEnd={() => {
                  setArrived(true)
                  express('proud', 1500)
                  squash('poke', 300)
                }}
              />
              <g transform="translate(78 70) rotate(-10) scale(0.86)">{figure}</g>
            </>
          ) : (
            figure
          )}
        </svg>
      </button>
      <p className={cn(s.bubble, bubbleClassName)} data-show={line ? true : undefined} aria-live="polite">
        {line}
      </p>
    </div>
  )
}
