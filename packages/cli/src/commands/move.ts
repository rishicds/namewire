import { NamewireError } from '@rishicds/namewire-core'
import { defineCommand } from 'citty'
import { confirmAndApply } from '../flow.ts'
import { createRuntime } from '../runtime.ts'
import { readProjectConfig, writeProjectConfig } from '../settings.ts'
import { createIo, emit, p, pc, reportError } from '../ui.ts'
import { buildRequest, planArgs } from './connect.ts'

export default defineCommand({
  meta: {
    name: 'move',
    description: 'Move a domain to a new deploy target (attach there first, then switch DNS)',
  },
  args: {
    ...planArgs,
    to: { type: 'string', required: true, description: 'New target: vercel, netlify, fly, server' },
  },
  async run({ args }) {
    const io = createIo(args)
    try {
      const rt = await createRuntime()
      const config = await readProjectConfig(rt.cwd)
      const domain = args.domain ?? config.domain
      if (!domain)
        throw new NamewireError('VALIDATION', 'Which domain?', {
          fix: 'Pass --domain, or run it in the project that connected it.',
        })
      if (!io.json) p.intro(pc.bgMagenta(pc.white(' namewire move ')))
      // Same engine as connect: records already in the lockfile become updates, so the
      // new target is attached before DNS switches and the old records go in one plan.
      // ponytail: no TTL-lowering pre-step yet; add a two-phase move when long TTLs bite.
      const request = await buildRequest(rt, io, { ...args, domain, target: args.to })
      const result = await confirmAndApply(rt, io, await rt.kit.plan(request), { dryRun: args['dry-run'] })
      if (result.applied) {
        await writeProjectConfig(rt.cwd, { ...config, domain, target: request.target })
        if (!io.json) p.outro(`${domain} now runs on ${args.to}.`)
      }
      emit(io, result)
    } catch (e) {
      reportError(io, e)
    }
  },
})
