import { NamewireError } from '@rishicds/namewire-core'
import { defineCommand } from 'citty'
import { confirmAndApply } from '../flow.ts'
import { createRuntime } from '../runtime.ts'
import { readProjectConfig } from '../settings.ts'
import { createIo, emit, p, pc, reportError } from '../ui.ts'

export default defineCommand({
  meta: { name: 'disconnect', description: 'Remove only the records namewire created' },
  args: {
    domain: {
      type: 'positional',
      required: false,
      description: 'Domain to disconnect (default: from domains.config.ts)',
    },
    yes: { type: 'boolean', alias: 'y', description: 'Apply without asking' },
    'dry-run': { type: 'boolean', description: 'Only show the plan' },
    json: { type: 'boolean', description: 'Machine-readable output' },
  },
  async run({ args }) {
    const io = createIo(args)
    try {
      const rt = await createRuntime()
      const domain = args.domain ?? (await readProjectConfig(rt.cwd)).domain
      if (!domain)
        throw new NamewireError('VALIDATION', 'Which domain?', {
          fix: 'Pass it: `namewire disconnect app.example.com`.',
        })
      if (!io.json) p.intro(pc.bgRed(pc.white(' namewire disconnect ')))
      const result = await confirmAndApply(rt, io, await rt.kit.planDisconnect(domain), {
        dryRun: args['dry-run'],
      })
      if (result.applied && !io.json)
        p.outro(`${domain} disconnected. Everything else on the domain is untouched.`)
      emit(io, result)
    } catch (e) {
      reportError(io, e)
    }
  },
})
