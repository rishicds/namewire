import 'server-only'
import { createKit, type Plugin, type Provider, type Target, toNamewireError } from '@rishicds/namewire-core'
import { nodeDns } from '@rishicds/namewire-core/node'
import cloudflare from '@rishicds/namewire-provider-cloudflare'
import godaddy from '@rishicds/namewire-provider-godaddy'
import hostinger from '@rishicds/namewire-provider-hostinger'
import namecheap from '@rishicds/namewire-provider-namecheap'
import porkbun from '@rishicds/namewire-provider-porkbun'
import spaceship from '@rishicds/namewire-provider-spaceship'
import fly from '@rishicds/namewire-target-fly'
import netlify from '@rishicds/namewire-target-netlify'
import server from '@rishicds/namewire-target-server'
import vercel from '@rishicds/namewire-target-vercel'
import { listConnections, pgStore } from './db'

/**
 * The web app's composition root: which plugins it offers, and a Kit per signed-in user
 * built from their own linked accounts and their own Store. Mirrors cli/src/runtime.ts.
 */
export const PLUGINS: readonly Plugin[] = [
  cloudflare,
  porkbun,
  spaceship,
  godaddy,
  namecheap,
  hostinger,
  vercel,
  netlify,
  fly,
  server,
]

/** A public domain name: labels of letters, digits and hyphens, and a real-looking TLD. Never an IP. */
export const isDomain = (s: unknown): s is string =>
  typeof s === 'string' && /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(s)

export const pluginById = (id: string) => PLUGINS.find((p) => p.id === id)

/** What the browser may know about a plugin: never anything stored. */
export const publicPlugin = (p: Plugin) => ({
  id: p.id,
  name: p.name,
  kind: p.kind,
  tokenUrl: p.tokenUrl,
  scopes: p.scopes,
  setupHint: p.setupHint,
  fields: p.credentials.map(({ key, label, secret, optional }) => ({ key, label, secret, optional })),
})

export async function kitFor(userId: string) {
  const providers: Provider[] = []
  const targets: Record<string, Target> = {}
  const linked = new Map((await listConnections(userId)).map((c) => [c.pluginId, c]))
  for (const plugin of PLUGINS) {
    const row = linked.get(plugin.id)
    const creds = plugin.credentials.length === 0 ? {} : row?.credentials()
    if (!creds) continue
    if (plugin.kind === 'provider') providers.push(plugin.create(creds))
    else targets[plugin.id] = plugin.create(creds)
  }
  return createKit({ providers, targets, store: pgStore(userId), dns: nodeDns() })
}

/** Errors go back as code + plain-English fix, same as the CLI and MCP server. */
export function errorResponse(e: unknown, status = 400) {
  const err = toNamewireError(e).toJSON()
  return Response.json({ error: err }, { status })
}
