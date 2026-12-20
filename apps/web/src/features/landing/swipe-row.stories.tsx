import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { SwipeRow } from './swipe-row'

const CARDS = [
  'Shows the plan first',
  'Adopts live sites',
  'Never touches other records',
  'Snapshot and undo',
]

const meta = {
  title: 'Landing/SwipeRow',
  component: SwipeRow,
  args: {
    label: 'card',
    className: 'grid gap-4 md:grid-cols-2',
    children: CARDS.map((c) => (
      <div key={c} className="rounded-lg border border-border bg-surface p-6">
        <p className="font-medium">{c}</p>
        <p className="mt-1.5 text-sm text-fg-muted">A card in the row.</p>
      </div>
    )),
  },
  decorators: [(Story) => <div className="px-5">{Story()}</div>],
} satisfies Meta<typeof SwipeRow>

export default meta
type Story = StoryObj<typeof meta>

/** From md up: a plain grid. Narrow the canvas below 768px to get the swipeable row with buttons and a count. */
export const Default: Story = {}
