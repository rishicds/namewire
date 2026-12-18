import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readProjectConfig, writeProjectConfig } from '../src/settings.ts'

describe('domains.config.ts', () => {
  it('round-trips through a real TypeScript module', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'domainkit-'))
    expect(await readProjectConfig(dir)).toEqual({})
    const config = {
      domain: 'app.shop.com',
      provider: 'cloudflare',
      target: { id: 'vercel', project: "it's-mine" },
    }
    await writeProjectConfig(dir, config)
    expect(await readFile(join(dir, 'domains.config.ts'), 'utf8')).toContain('export default {')
    expect(await readProjectConfig(dir)).toEqual(config)
  })
})
