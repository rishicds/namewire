import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import liveDrawing from '@/features/connect/live.lottie.json'
import planDrawing from '@/features/landing/lottie/plan.lottie.json'
import { Lottie } from './lottie'

const meta = {
  title: 'Design system/Lottie',
  component: Lottie,
  args: { data: liveDrawing, className: 'size-56' },
  argTypes: { data: { control: false } },
} satisfies Meta<typeof Lottie>

export default meta
type Story = StoryObj<typeof meta>

/** Plays once when it scrolls into view. */
export const PlayOnce: Story = {}
export const Looping: Story = { args: { loop: true } }
export const Labelled: Story = { args: { data: planDrawing, label: 'A plan being checked off', loop: 2 } }
/** What reduced-motion users see: this frame, held. */
export const StillFrame: Story = { args: { still: 0 } }
