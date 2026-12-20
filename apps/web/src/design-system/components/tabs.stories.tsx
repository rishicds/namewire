import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'
import { CodeBlock } from './code-block'
import { Tabs } from './tabs'

const meta = {
  title: 'Design system/Tabs',
  component: Tabs,
  args: {
    label: 'Install',
    className: 'max-w-xl',
    items: [
      {
        id: 'cli',
        label: 'Terminal',
        content: <CodeBlock code="npx namewire connect" label="terminal" prompt />,
      },
      {
        id: 'mcp',
        label: 'AI agent',
        content: <CodeBlock code="claude mcp add namewire -- npx namewire mcp" label="terminal" prompt />,
      },
      {
        id: 'web',
        label: 'Website',
        content: (
          <p className="text-sm text-fg-muted">Open namewire.rishipaul.com/connect and follow the steps.</p>
        ),
      },
    ],
  },
} satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const StartOnSecond: Story = { args: { defaultId: 'mcp' } }

/** Arrow keys move and select, End jumps to the last tab. */
export const Keyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('tab', { name: 'Terminal' }))
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByRole('tab', { name: 'AI agent' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{End}')
    await expect(canvas.getByRole('tab', { name: 'Website' })).toHaveFocus()
  },
}
