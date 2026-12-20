import { NamewireError } from '@rishicds/namewire-core'
import { defineCommand } from 'citty'
import { readGlobalConfig, writeGlobalConfig } from '../settings.ts'
import { createIo, emit, p, pc, reportError } from '../ui.ts'

export default defineCommand({
  meta: { name: 'set-base', description: 'Set a default domain: new projects get <project>.<domain>' },
  args: {
    domain: {
      type: 'positional',
      required: false,
      description: 'e.g. rishipaul.com (omit to show the current one)',
    },
    json: { type: 'boolean', description: 'Machine-readable output' },
  },
  async run({ args }) {
    const io = createIo(args)
    try {
      const config = await readGlobalConfig()
      if (!args.domain) {
        if (!io.json) p.log.info(config.base ? `Base domain: ${pc.bold(config.base)}` : 'No base domain set.')
        return emit(io, { base: config.base ?? null })
      }
      const base = args.domain.trim().toLowerCase().replace(/\.$/, '')
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(base))
        throw new NamewireError('VALIDATION', `"${args.domain}" is not a domain.`, {
          fix: 'Use a bare domain like example.com.',
        })
      await writeGlobalConfig({ ...config, base })
      if (!io.json) p.log.success(`New projects will be offered ${pc.bold(`<project>.${base}`)}.`)
      emit(io, { base })
    } catch (e) {
      reportError(io, e)
    }
  },
})
