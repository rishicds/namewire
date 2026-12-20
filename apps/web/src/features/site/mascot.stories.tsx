import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Mascot, type MascotPose } from './mascot'

const POSES: MascotPose[] = ['idle', 'wave', 'type', 'shield', 'star', 'celebrate', 'lost']

const meta = {
  title: 'Site/Mascot',
  component: Mascot,
  args: { pose: 'idle', className: 'w-56', stage: false },
  argTypes: { pose: { control: 'select', options: POSES } },
} satisfies Meta<typeof Mascot>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}
export const Wave: Story = { args: { pose: 'wave' } }
export const Type: Story = { args: { pose: 'type' } }
export const Shield: Story = { args: { pose: 'shield' } }
export const Star: Story = { args: { pose: 'star' } }
export const Celebrate: Story = { args: { pose: 'celebrate' } }
export const Lost: Story = { args: { pose: 'lost' } }

export const AllPoses: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
      {POSES.map((pose) => (
        <figure key={pose} className="grid justify-items-center gap-2">
          <Mascot pose={pose} stage={false} className="w-full max-w-36" />
          <figcaption className="font-mono text-xs text-fg-subtle">{pose}</figcaption>
        </figure>
      ))}
    </div>
  ),
}

/** The satellite plugging its wire into the planet. */
export const Scene: Story = { args: { scene: true, className: 'w-full max-w-md' } }
export const SceneNotConnected: Story = {
  args: { scene: true, connected: false, className: 'w-full max-w-md' },
}

export const Saying: Story = { args: { pose: 'celebrate', say: { text: 'It’s live!' } } }

/** A poke gets a wiggle and a line in the speech bubble. */
export const Poked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Poke the namewire satellite' }))
    await waitFor(() => expect(canvas.getByText('Plan first. Then yes.')).toBeInTheDocument())
  },
}
