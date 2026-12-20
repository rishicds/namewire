import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Globe, LoaderCircle } from 'lucide-react'
import { expect, userEvent, within } from 'storybook/test'
import { Field, Input, Textarea } from './input'

const meta = {
  title: 'Design system/Input',
  component: Input,
  args: { placeholder: 'app.example.com', 'aria-label': 'Domain' },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}
export const Filled: Story = { args: { defaultValue: 'shop.rishipaul.com' } }
export const Leading: Story = { args: { leading: <Globe className="size-4" /> } }
export const Checking: Story = {
  args: {
    defaultValue: 'shop.com',
    leading: <Globe className="size-4" />,
    trailing: <LoaderCircle className="size-4 animate-spin" />,
  },
}
export const Disabled: Story = { args: { disabled: true, defaultValue: 'shop.com' } }
export const Invalid: Story = { args: { 'aria-invalid': true, defaultValue: 'not a domain' } }

export const Typing: Story = {
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByRole('textbox', { name: 'Domain' })
    await userEvent.type(input, 'shop.com')
    await expect(input).toHaveValue('shop.com')
  },
}

export const FieldWithHint: Story = {
  render: () => (
    <Field label="Your domain" hint="The address people type, like shop.com.">
      {({ id, describedBy, invalid }) => (
        <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} placeholder="shop.com" />
      )}
    </Field>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByLabelText('Your domain')).toHaveAccessibleDescription(
      'The address people type, like shop.com.',
    )
  },
}

export const FieldWithError: Story = {
  render: () => (
    <Field label="Your domain" error="That does not look like a domain.">
      {({ id, describedBy, invalid }) => (
        <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} defaultValue="shop" />
      )}
    </Field>
  ),
}

export const PasteArea: Story = {
  render: () => (
    <Field label="Paste what Lovable shows you" hint="Any format works: a table, a list, or lines of text.">
      {({ id, describedBy }) => (
        <Textarea
          id={id}
          aria-describedby={describedBy}
          rows={6}
          defaultValue={'Type\tName\tValue\nA\t@\t185.158.133.1\nTXT\t_lovable\tlovable_verify=abc123'}
        />
      )}
    </Field>
  ),
}
