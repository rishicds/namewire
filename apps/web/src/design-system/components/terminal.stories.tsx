import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { CopyButton } from './copy-button'
import { Terminal } from './terminal'

const meta = {
  title: 'Design system/Terminal',
  component: Terminal,
  args: { className: 'max-w-xl' },
  render: (args) => (
    <Terminal {...args}>
      <p>
        <span className="text-term-accent">$</span> npx namewire connect shop.com
      </p>
      <p className="text-term-dim">Found a Vercel project shop (.vercel/project.json)</p>
      <p>+ CNAME shop.com → cname.vercel-dns.com</p>
      <p className="text-term-accent">Live → https://shop.com</p>
    </Terminal>
  ),
} satisfies Meta<typeof Terminal>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const CustomTitle: Story = { args: { title: 'namewire connect' } }
export const WithActions: Story = {
  args: { actions: <CopyButton value="npx namewire connect shop.com" label="Copy command" /> },
}
