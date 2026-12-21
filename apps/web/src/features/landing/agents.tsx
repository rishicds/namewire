import { CopyButton } from '@/design-system'
import { CopyPromptButton } from './copy-command'
import { AGENT_PROMPT, AGENTS, agentLogo, CONNECT_COMMAND } from './data'

/** Right under the hero: the agents namewire works in, the command, and the prompt to paste into any of them. */
export function Agents() {
  return (
    <section id="agents" aria-labelledby="agents-title" className="mx-auto max-w-3xl px-5 py-14 sm:py-20">
      <h2
        id="agents-title"
        className="text-center text-sm font-medium tracking-[0.12em] text-fg-muted uppercase"
      >
        Works with any coding agent
      </h2>
      <ul className="mx-auto mt-6 flex max-w-2xl flex-wrap items-center justify-center gap-x-5 gap-y-4">
        {AGENTS.map((a) => (
          <li key={a.slug} title={a.name}>
            {/* biome-ignore lint/performance/noImgElement: tiny static SVG marks; next/image adds nothing here */}
            <img src={agentLogo(a)} alt={a.name} width={28} height={28} className="size-7" />
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-5 max-w-2xl text-center text-xs leading-5 text-fg-subtle">
        {AGENTS.map((a) => a.name).join(' · ')}, and any other agent that can run a command or use MCP.
      </p>

      <div className="mt-10 grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-fg-muted">
          <span>In a terminal:</span>
          <span className="flex h-10 items-center gap-1 rounded-md border border-white/10 bg-term-bg pr-1 pl-3 font-mono text-term-fg [color-scheme:dark]">
            <span aria-hidden className="text-term-accent">
              $
            </span>
            <span className="mr-2">{CONNECT_COMMAND}</span>
            <CopyButton value={CONNECT_COMMAND} label="Copy command" />
          </span>
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
            <span className="text-sm font-medium">Or paste this into your coding agent</span>
            <CopyPromptButton />
          </div>
          <pre className="overflow-x-auto px-4 py-4 font-mono text-[13px] leading-6 whitespace-pre-wrap text-fg-muted">
            {AGENT_PROMPT}
          </pre>
        </div>
        <p className="text-center text-xs text-fg-subtle">
          Your agent shows you the plan first. Nothing changes until you say yes, and your keys never go in
          the chat.
        </p>
      </div>
    </section>
  )
}
