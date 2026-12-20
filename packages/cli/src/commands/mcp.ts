import { startMcpServer } from '@rishicds/namewire-mcp'
import { defineCommand } from 'citty'
import { createRuntime, isTarget } from '../runtime.ts'
import { VERSION } from '../version.ts'

export default defineCommand({
  meta: { name: 'mcp', description: 'Run the MCP server on stdio, for AI agents (Claude Code, Cursor, …)' },
  async run() {
    const rt = await createRuntime()
    // stdout belongs to the protocol: nothing else may print to it from here on.
    startMcpServer({ kit: rt.kit, targetPlugins: rt.plugins.filter(isTarget), cwd: rt.cwd, version: VERSION })
  },
})
