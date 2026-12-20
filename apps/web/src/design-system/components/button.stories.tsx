import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { ArrowRight, Star } from 'lucide-react'
import { expect, fn, userEvent, within } from 'storybook/test'
import { Button, type ButtonSize, type ButtonVariant, buttonStyles } from './button'

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'outline', 'ghost']
const SIZES: ButtonSize[] = ['sm', 'md', 'lg']

const meta = {
  title: 'Design system/Button',
  component: Button,
  args: { children: 'Connect a domain', variant: 'primary', size: 'md', onClick: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: VARIANTS },
    size: { control: 'inline-radio', options: SIZES },
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Connect a domain' }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
export const Secondary: Story = { args: { variant: 'secondary' } }
export const Outline: Story = { args: { variant: 'outline' } }
export const Ghost: Story = { args: { variant: 'ghost' } }

export const Loading: Story = {
  args: { loading: true, children: 'Connecting…' },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button')
    await expect(button).toBeDisabled()
    await expect(button).toHaveAttribute('aria-busy', 'true')
  },
}

export const Disabled: Story = { args: { disabled: true } }

export const WithIcons: Story = {
  render: (args) => (
    <div className="flex flex-wrap gap-3">
      <Button {...args}>
        Get started <ArrowRight />
      </Button>
      <Button {...args} variant="secondary">
        <Star /> Star on GitHub
      </Button>
    </div>
  ),
}

export const Matrix: Story = {
  render: () => (
    <div className="grid gap-4">
      {VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-wrap items-center gap-3">
          {SIZES.map((size) => (
            <Button key={size} variant={variant} size={size}>
              {variant} {size}
            </Button>
          ))}
        </div>
      ))}
    </div>
  ),
}

/** `buttonStyles` makes links look like buttons. */
export const AsLink: Story = {
  render: () => (
    <a href="#docs" className={buttonStyles({ variant: 'outline', size: 'lg' })}>
      Read the docs
    </a>
  ),
}
