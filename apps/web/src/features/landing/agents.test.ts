import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { AGENT_PROMPT, AGENTS } from './data'

const web = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url))
const readme = readFileSync(web('../../README.md'), 'utf8')
const files = (a: (typeof AGENTS)[number]) => (a.mono ? [`${a.slug}-dark`, `${a.slug}-light`] : [a.slug])

it('has a logo file for every agent', () => {
  for (const a of AGENTS)
    for (const f of files(a)) expect(existsSync(web(`public/agents/${f}.svg`)), f).toBe(true)
})

it('keeps the README in step with the landing page: same prompt, same agents', () => {
  expect(readme).toContain(AGENT_PROMPT)
  for (const a of AGENTS) {
    expect(readme).toContain(`alt="${a.name}"`)
    for (const f of files(a)) expect(readme).toContain(`./apps/web/public/agents/${f}.svg`)
  }
})

it('never tells the agent to take keys through the chat', () => {
  expect(AGENT_PROMPT).toMatch(/Never ask me to paste keys/)
  expect(AGENT_PROMPT).toMatch(/--dry-run/)
})
