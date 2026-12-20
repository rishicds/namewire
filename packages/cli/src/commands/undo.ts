import { NamewireError } from '@rishicds/namewire-core'
import { defineCommand } from 'citty'
import { confirmAndApply } from '../flow.ts'
import { createRuntime } from '../runtime.ts'
import { readProjectConfig } from '../settings.ts'
import { createIo, emit, p, pc, reportError } from '../ui.ts'

export default defineCommand({
  meta: {
    name: 'undo',
    description: 'Put a domain back the way it was before the last apply (from its snapshot)',
  },
  args: {
    domain: {
      type: 'positional',
      required: false,
      description: 'Domain to restore (default: from domains.config.ts)',
    },
    snapshot: { type: 'string', description: 'A specific snapshot ID (default: the newest)' },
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
          fix: 'Pass it: `namewire undo app.example.com`.',
        })
      if (!io.json) p.intro(pc.bgYellow(pc.black(' namewire undo ')))
      const result = await confirmAndApply(rt, io, await rt.kit.planRestore(domain, args.snapshot), {
        dryRun: args['dry-run'],
        verify: false,
      })
      if (result.applied && !io.json) p.outro('Restored.')
      emit(io, result)
    } catch (e) {
      reportError(io, e)
    }
  },
})
