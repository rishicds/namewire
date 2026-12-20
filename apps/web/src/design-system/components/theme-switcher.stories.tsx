import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, userEvent, within } from 'storybook/test'
import { AccentPicker, ModeToggle, ThemeSwitcher } from './theme-switcher'

/** These write to <html> and localStorage, like on the site; the toolbar switches reset them. */
const meta = {
  title: 'Design system/ThemeSwitcher',
  component: ThemeSwitcher,
} satisfies Meta<typeof ThemeSwitcher>

export default meta
type Story = StoryObj<typeof meta>

export const Header: Story = {}

export const Mode: Story = { render: () => <ModeToggle /> }

export const Accent: Story = { render: () => <AccentPicker /> }

/** Opens the native popover and picks Ember. */
export const PickEmber: Story = {
  render: () => <AccentPicker />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Choose accent theme' }))
    await userEvent.click(canvas.getByRole('radio', { name: /Ember/ }))
    await expect(document.documentElement).toHaveAttribute('data-theme', 'ember')
    localStorage.removeItem('nw-theme') // don't leak the pick into other stories
  },
}
