import { AGENTS, agentLogo } from './data'

/** Right under the hero: the coding agents the hero's "Copy prompt" works in. */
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
    </section>
  )
}
