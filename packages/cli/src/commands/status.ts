import type { DomainStatus } from '@rishicds/namewire-core'
import { defineCommand } from 'citty'
import { createRuntime } from '../runtime.ts'
import { createIo, emit, p, pc, reportError, task } from '../ui.ts'

export default defineCommand({
  meta: {
    name: 'status',
    description: 'Is it connected, is HTTPS valid, has anything drifted, when does the domain expire',
  },
  args: {
    domain: {
      type: 'positional',
      required: false,
      description: 'One domain (default: every domain in namewire.lock)',
    },
    json: { type: 'boolean', description: 'Machine-readable output' },
  },
  async run({ args }) {
    const io = createIo(args)
    try {
      const rt = await createRuntime()
      const s = task(io, 'Checking…')
      const statuses = await rt.kit.status(args.domain)
      s.stop(
        statuses.length
          ? `${statuses.length} domain${statuses.length === 1 ? '' : 's'}`
          : 'namewire does not manage any domains here yet. Run `namewire connect`.',
      )
      if (!io.json) for (const st of statuses) p.note(render(st), st.domain)
      if (statuses.some((st) => st.drift.length > 0)) process.exitCode = 2
      emit(io, statuses)
    } catch (e) {
      reportError(io, e)
    }
  },
})

const mark = (ok: boolean | undefined) => (ok === undefined ? pc.dim('–') : ok ? pc.green('✓') : pc.red('✗'))

function render(st: DomainStatus): string {
  const days = st.expiresAt ? Math.round((Date.parse(st.expiresAt) - Date.now()) / 86_400_000) : undefined
  const lines = [
    `${mark(st.dns)} Points at ${st.target ? `${st.target.project} on ${st.target.id}` : 'your site'}`,
    `${mark(st.https)} HTTPS ${st.targetStatus?.message ? pc.dim(`(${st.targetStatus.message})`) : ''}`,
    `${mark(st.drift.length === 0)} ${st.drift.length === 0 ? 'No drift' : `${st.drift.length} record${st.drift.length === 1 ? '' : 's'} changed by hand`}`,
    ...st.drift.map((d) =>
      pc.yellow(
        `    ${d.expected.type} ${d.expected.name}: expected ${d.expected.content}, found ${d.found?.content ?? 'nothing'}`,
      ),
    ),
    days === undefined
      ? `${pc.dim('–')} Expiry unknown`
      : `${mark(days > 30)} Expires in ${days} days ${pc.dim(st.expiresAt?.slice(0, 10) ?? '')}`,
  ]
  if (st.drift.length)
    lines.push('', pc.dim('Put it back with `namewire connect` (it shows the plan first).'))
  return lines.join('\n')
}
