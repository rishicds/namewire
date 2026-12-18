/**
 * Composition root: the only place that knows which concrete plugins, stores and
 * resolvers exist. Commands (and the MCP server) get a ready Kit from here.
 */
import { join } from 'node:path'
import {
  createKit,
  type Plugin,
  type Provider,
  type ProviderPlugin,
  type Target,
  type TargetPlugin,
} from '@domainkit/core'
import { fileStore, nodeDns } from '@domainkit/core/node'
import cloudflare from '@domainkit/provider-cloudflare'
import porkbun from '@domainkit/provider-porkbun'
import spaceship from '@domainkit/provider-spaceship'
import fly from '@domainkit/target-fly'
import netlify from '@domainkit/target-netlify'
import server from '@domainkit/target-server'
import vercel from '@domainkit/target-vercel'
import { readCredentials, readProjectConfig } from './settings.ts'

export const BUILTIN_PLUGINS: readonly Plugin[] = [
  cloudflare,
  porkbun,
  spaceship,
  vercel,
  netlify,
  fly,
  server,
]

/** Built-ins plus any community plugins listed in `domains.config.ts`. */
export async function loadPlugins(cwd: string): Promise<Plugin[]> {
  const { plugins = [] } = await readProjectConfig(cwd)
  const extra = await Promise.all(
    plugins.map(async (name) => ((await import(name)) as { default: Plugin }).default),
  )
  return [...BUILTIN_PLUGINS, ...extra]
}

export const isProvider = (p: Plugin): p is ProviderPlugin => p.kind === 'provider'
export const isTarget = (p: Plugin): p is TargetPlugin => p.kind === 'target'

export async function createRuntime(cwd = process.cwd()) {
  const plugins = await loadPlugins(cwd)
  const providers: Provider[] = []
  const targets: Record<string, Target> = {}
  for (const plugin of plugins) {
    const creds = readCredentials(plugin)
    if (!creds) continue
    if (isProvider(plugin)) providers.push(plugin.create(creds))
    else targets[plugin.id] = plugin.create(creds)
  }
  const kit = createKit({
    providers,
    targets,
    store: fileStore({ lockPath: join(cwd, 'domainkit.lock') }),
    dns: nodeDns(),
  })
  return {
    kit,
    cwd,
    plugins,
    pluginById: (id: string) => plugins.find((p) => p.id === id),
    /** Plugins the user has credentials for. */
    connected: plugins.filter((p) => providers.some((x) => x.id === p.id) || p.id in targets),
  }
}

export type Runtime = Awaited<ReturnType<typeof createRuntime>>
