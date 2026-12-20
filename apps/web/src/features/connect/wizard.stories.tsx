import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { type ReactNode, useReducer } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { type Action, initialState, reducer, type WizardState } from './machine'
import { StepAccount } from './step-account'
import { StepDomain } from './step-domain'
import { StepLive } from './step-live'
import { StepPlan } from './step-plan'
import { StepSite } from './step-site'
import { ConnectWizard } from './wizard'

/**
 * The Connect wizard, whole and step by step. Each step story starts from a realistic state and
 * runs on the real reducer, so it stays clickable. Domain lookups call /api/lookup, which only the
 * Next server has; here they fail quietly.
 */
const meta = {
  title: 'Connect/Wizard',
  component: ConnectWizard,
} satisfies Meta<typeof ConnectWizard>

export default meta
type Story = StoryObj<typeof meta>

type Dispatch = (a: Action) => void

/** Holds a step's state in the real reducer so its controls work. */
function Live({
  start,
  children,
}: {
  start: Partial<WizardState>
  children: (s: WizardState, d: Dispatch) => ReactNode
}) {
  const [state, dispatch] = useReducer(reducer, { ...initialState, ...start })
  return <div className="max-w-4xl">{children(state, dispatch)}</div>
}

const lovable = 'Type\tName\tValue\nA\t@\t185.158.133.1\nTXT\t_lovable\tlovable_verify=abc123'

export const Wizard: Story = {}

export const SitePicker: Story = {
  render: () => <Live start={{}}>{(s, d) => <StepSite state={s} dispatch={d} />}</Live>,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('radio', { name: /Vercel/ }))
    await expect(canvas.getByText(/connects in one click\./)).toBeInTheDocument()
  },
}

export const SitePasteRecords: Story = {
  render: () => (
    <Live start={{ platformId: 'lovable', pasted: lovable }}>
      {(s, d) => <StepSite state={s} dispatch={d} />}
    </Live>
  ),
}

export const SiteServer: Story = {
  render: () => (
    <Live start={{ platformId: 'server', serverIp: '203.0.113.10' }}>
      {(s, d) => <StepSite state={s} dispatch={d} />}
    </Live>
  ),
}

export const Domain: Story = {
  render: () => (
    <Live start={{ step: 1, platformId: 'vercel' }}>{(s, d) => <StepDomain state={s} dispatch={d} />}</Live>
  ),
}

export const DomainChosen: Story = {
  render: () => (
    <Live
      start={{ step: 1, platformId: 'vercel', hasDomain: true, domain: 'shop.com', companyId: 'cloudflare' }}
    >
      {(s, d) => <StepDomain state={s} dispatch={d} />}
    </Live>
  ),
}

export const AccountOAuth: Story = {
  render: () => (
    <Live
      start={{ step: 2, platformId: 'vercel', hasDomain: true, domain: 'shop.com', companyId: 'cloudflare' }}
    >
      {(s, d) => <StepAccount state={s} dispatch={d} />}
    </Live>
  ),
}

export const AccountToken: Story = {
  render: () => (
    <Live
      start={{ step: 2, platformId: 'vercel', hasDomain: true, domain: 'shop.com', companyId: 'porkbun' }}
    >
      {(s, d) => <StepAccount state={s} dispatch={d} />}
    </Live>
  ),
}

export const AccountManual: Story = {
  render: () => (
    <Live start={{ step: 2, platformId: 'vercel', hasDomain: true, domain: 'shop.com', companyId: 'manual' }}>
      {(s, d) => <StepAccount state={s} dispatch={d} />}
    </Live>
  ),
}

const planState: WizardState = {
  ...initialState,
  step: 3,
  platformId: 'lovable',
  pasted: lovable,
  hasDomain: true,
  domain: 'shop.com',
  companyId: 'cloudflare',
  accountLabel: 'Cloudflare · rishi@example.com',
}

export const Plan: Story = { render: () => <StepPlan state={planState} onConnect={() => {}} /> }

/** A rule the records break (a pointing record at the apex without flattening) shows in plain words. */
export const PlanProblem: Story = {
  render: () => (
    <StepPlan
      state={{
        ...planState,
        platformId: 'framer',
        pasted: 'CNAME @ sites.framer.app',
        companyId: 'porkbun',
      }}
      onConnect={() => {}}
    />
  ),
}

export const GoingLiveChecking: Story = {
  render: () => <StepLive state={{ ...planState, step: 4, phase: 'checking' }} onRestart={() => {}} />,
}
export const GoingLiveSecuring: Story = {
  render: () => <StepLive state={{ ...planState, step: 4, phase: 'securing' }} onRestart={() => {}} />,
}
export const IsLive: Story = {
  render: () => <StepLive state={{ ...planState, step: 4, phase: 'live' }} onRestart={() => {}} />,
}
