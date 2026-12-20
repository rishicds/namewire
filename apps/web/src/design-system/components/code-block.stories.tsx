import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { CodeBlock } from './code-block'

const meta = {
  title: 'Design system/CodeBlock',
  component: CodeBlock,
  args: { code: 'npx namewire connect shop.com', label: 'terminal', prompt: true, className: 'max-w-xl' },
} satisfies Meta<typeof CodeBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Shell: Story = {}

export const MultipleCommands: Story = {
  args: { code: 'npx namewire login cloudflare\nnpx namewire connect shop.com --dry-run' },
}

export const Json: Story = {
  args: {
    label: '.mcp.json',
    prompt: false,
    code: JSON.stringify(
      { mcpServers: { namewire: { command: 'npx', args: ['namewire', 'mcp'] } } },
      null,
      2,
    ),
  },
}

export const NoLabel: Story = { args: { label: undefined } }
