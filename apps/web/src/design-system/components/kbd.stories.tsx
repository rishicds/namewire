import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Kbd } from './kbd'

const meta = {
  title: 'Design system/Kbd',
  component: Kbd,
  args: { children: 'K' },
} satisfies Meta<typeof Kbd>

export default meta
type Story = StoryObj<typeof meta>

export const Single: Story = {}

export const Shortcut: Story = {
  render: () => (
    <p className="flex items-center gap-1.5 text-sm text-fg-muted">
      Search the docs <Kbd>⌘</Kbd>
      <Kbd>K</Kbd>, cancel with <Kbd>Esc</Kbd>
    </p>
  ),
}
