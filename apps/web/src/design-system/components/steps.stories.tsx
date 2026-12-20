import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { Steps } from './steps'

const ITEMS = [
  { id: 'site', label: 'Your site' },
  { id: 'domain', label: 'Your domain' },
  { id: 'account', label: 'Connect' },
  { id: 'plan', label: 'Review' },
  { id: 'live', label: 'Go live' },
]

const meta = {
  title: 'Design system/Steps',
  component: Steps,
  args: { items: ITEMS, current: 2 },
  argTypes: { current: { control: { type: 'range', min: 0, max: ITEMS.length } } },
} satisfies Meta<typeof Steps>

export default meta
type Story = StoryObj<typeof meta>

export const Vertical: Story = {}
export const Horizontal: Story = { args: { orientation: 'horizontal' } }
export const FirstStep: Story = { args: { current: 0 } }
export const AllDone: Story = { args: { current: ITEMS.length } }

/** With `onSelect`, finished steps become buttons that jump back. */
export const JumpBack: Story = {
  render: (args) => {
    const [current, setCurrent] = useState(3)
    return <Steps {...args} current={current} onSelect={setCurrent} />
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: /Your domain/ }))
    await expect(canvas.getByText('Your domain').closest('li')).toHaveAttribute('aria-current', 'step')
  },
}
