import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Badge, type BadgeTone } from './badge'

const TONES: BadgeTone[] = ['neutral', 'accent', 'success', 'warning', 'danger']

const meta = {
  title: 'Design system/Badge',
  component: Badge,
  args: { children: 'Live', tone: 'success', dot: true },
  argTypes: { tone: { control: 'inline-radio', options: TONES } },
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const AllTones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {TONES.map((tone) => (
        <Badge key={tone} tone={tone}>
          {tone}
        </Badge>
      ))}
    </div>
  ),
}

export const WithDot: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Badge tone="success" dot>
        Live
      </Badge>
      <Badge tone="warning" dot>
        Securing
      </Badge>
      <Badge tone="danger" dot>
        Drifted
      </Badge>
      <Badge tone="neutral" dot>
        Not connected
      </Badge>
    </div>
  ),
}
