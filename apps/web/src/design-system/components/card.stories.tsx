import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Badge } from './badge'
import { Card } from './card'

const meta = {
  title: 'Design system/Card',
  component: Card,
  args: { variant: 'default', className: 'max-w-sm p-6' },
  argTypes: { variant: { control: 'inline-radio', options: ['default', 'hairline', 'plain'] } },
  render: (args) => (
    <Card {...args}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-medium">shop.rishipaul.com</h3>
        <Badge tone="success" dot>
          Live
        </Badge>
      </div>
      <p className="text-sm text-fg-muted">Points at your Vercel site. HTTPS is on. Nothing has drifted.</p>
    </Card>
  ),
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Hairline: Story = { args: { variant: 'hairline' } }
export const Plain: Story = { args: { variant: 'plain' } }
