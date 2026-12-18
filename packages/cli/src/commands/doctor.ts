import { defineCommand } from 'citty'
import { createRuntime, isProvider } from '../runtime.ts'
import { readCredentials } from '../settings.ts'
import { createIo, emit, p, pc, reportError, task } from '../ui.ts'

export default defineCommand({
  meta: {
    name: 'doctor',
    description: 'Check every key, API opt-in, IP allow-list and rate limit, with a fix for each problem',
  },
  args: { json: { type: 'boolean', description: 'Machine-readable output' } },
  async run({ args }) {
    const io = createIo(args)
    try {
      const rt = await createRuntime()
      const s = task(io, 'Checking every connected account…')
      const providers = await rt.kit.doctor()
      const targets = rt.plugins
        .filter((x) => !isProvider(x))
        .map((x) => ({ target: x.id, configured: !!readCredentials(x) }))
      s.stop('Done')
      if (!io.json) {
        const lines = [
          ...providers.map((r) => {
            const name = rt.pluginById(r.provider)?.name ?? r.provider
            return r.ok
              ? `${pc.green('✓')} ${name} ${pc.dim(`· ${r.domains} domains`)}`
              : `${pc.red('✗')} ${name}: ${r.error?.message}\n    ${pc.cyan('Fix:')} ${r.error?.fix}`
          }),
          ...targets.map(
            (t) =>
              `${t.configured ? pc.green('✓') : pc.dim('○')} ${rt.pluginById(t.target)?.name}${t.configured ? '' : pc.dim(' · not connected')}`,
          ),
        ]
        if (providers.length === 0)
          lines.unshift(
            `${pc.yellow('!')} No DNS provider connected. ${pc.cyan('Fix:')} domainkit login cloudflare`,
          )
        p.note(lines.join('\n'), 'doctor')
      }
      if (providers.some((r) => !r.ok)) process.exitCode = 1
      emit(io, { providers, targets })
    } catch (e) {
      reportError(io, e)
    }
  },
})
