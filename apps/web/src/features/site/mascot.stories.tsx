import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { ChatPanel } from './companion'
import { MASCOT_MOODS, Mascot, type MascotMood, type MascotPose } from './mascot'

const POSES: MascotPose[] = ['idle', 'wave', 'type', 'shield', 'star', 'celebrate', 'lost']

const meta = {
  title: 'Site/Mascot',
  component: Mascot,
  args: { pose: 'idle', className: 'w-56', stage: false },
  argTypes: {
    pose: { control: 'select', options: POSES },
    mood: { control: 'select', options: [undefined, ...MASCOT_MOODS] },
  },
} satisfies Meta<typeof Mascot>

export default meta
type Story = StoryObj<typeof meta>

/** Every prop in one place. Hover it, poke it fast, copy something, select text, or leave it alone for 20 s. */
export const Playground: Story = {
  args: { pose: 'idle', mood: undefined, say: undefined, talking: false, className: 'w-64' },
}

// One story per mood.
export const Happy: Story = { args: { mood: 'happy' } }
export const Excited: Story = { args: { mood: 'excited' } }
export const Curious: Story = { args: { mood: 'curious' } }
export const Focused: Story = { args: { mood: 'focused' } }
export const Proud: Story = { args: { mood: 'proud' } }
export const Worried: Story = { args: { mood: 'worried' } }
export const Sleepy: Story = { args: { mood: 'sleepy' } }
export const Love: Story = { args: { mood: 'love' } }

export const AllMoods: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
      {MASCOT_MOODS.map((mood: MascotMood) => (
        <figure key={mood} className="grid justify-items-center gap-2">
          <Mascot mood={mood} stage={false} className="w-full max-w-36" />
          <figcaption className="font-mono text-xs text-fg-subtle">{mood}</figcaption>
        </figure>
      ))}
    </div>
  ),
}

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

/** Small sizes: the floating chat button is 48px wide. */
export const Sizes: Story = {
  render: () => (
    <div className="flex items-end gap-8">
      {[48, 96, 160, 240].map((w) => (
        <div key={w} style={{ width: w }}>
          <Mascot stage={false} />
        </div>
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

/** A poke gets a squash and a line in the speech bubble. */
export const Poked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Poke the namewire satellite' }))
    await waitFor(() => expect(canvas.getByText('Plan first. Then yes.')).toBeInTheDocument())
  },
}

/** Rapid pokes escalate: giggle, then dizzy, then mock-annoyed. */
export const PokeEscalation: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button', { name: 'Poke the namewire satellite' })
    for (let i = 0; i < 6; i++) await userEvent.click(button)
    await waitFor(() => expect(canvas.getByText('Okay. That’s enough pokes.')).toBeInTheDocument())
  },
}

/** The chat with Wire, the landing companion: prebuilt questions, no free text. */
export const Chat: StoryObj<typeof ChatPanel> = {
  render: () => (
    <div className="relative h-[34rem] w-[22rem]">
      <ChatPanel onClose={() => {}} className="!bottom-0" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Is it free?' }))
    await waitFor(() => expect(canvas.getByText(/free and open source/)).toBeInTheDocument(), {
      timeout: 3000,
    })
    expect(canvas.getByRole('button', { name: /Back to questions/ })).toBeInTheDocument()
  },
}
