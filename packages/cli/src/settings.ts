import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Entry } from '@napi-rs/keyring'
import { type Credentials, NamewireError, type Plugin } from '@rishicds/namewire-core'
import { namewireHome } from '@rishicds/namewire-core/node'

/**
 * Everything the CLI remembers, in three places:
 *   OS keychain              credentials (never sent anywhere but the provider)
 *   ~/.namewire/config.json machine defaults: the base domain
 *   ./domains.config.ts      this project's choices: domain, target, provider, extra plugins
 */

// ── Credentials ──────────────────────────────────────────────────────────────

const SERVICE = 'namewire'

/**
 * Load `./.env` (where `login --env` writes keys) into process.env. Variables already set
 * in the environment win; a missing file is fine. Values are never printed.
 */
export function loadProjectEnv(cwd: string) {
  try {
    process.loadEnvFile(join(cwd, '.env'))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
  }
}

/** Env vars win (handy for scripts), then the keychain. `{}` for plugins that need no key. */
export function readCredentials(plugin: Plugin): Credentials | undefined {
  if (plugin.credentials.length === 0) return {}
  const fromEnv: Credentials = {}
  for (const f of plugin.credentials) {
    const v = f.env ? process.env[f.env] : undefined
    if (v) fromEnv[f.key] = v
  }
  const complete = (c: Credentials) => plugin.credentials.every((f) => f.optional || c[f.key])
  if (complete(fromEnv)) return fromEnv
  const stored = keychainGet(plugin.id)
  const merged = stored ? { ...stored, ...fromEnv } : undefined
  return merged && complete(merged) ? merged : undefined
}

export async function saveCredentials(
  plugin: Plugin,
  creds: Credentials,
  opts: { env?: boolean; cwd: string },
) {
  if (opts.env) {
    const lines = plugin.credentials
      .filter((f) => f.env && creds[f.key])
      .map((f) => `${f.env}=${creds[f.key]}`)
    await appendFile(join(opts.cwd, '.env'), `\n# namewire: ${plugin.name}\n${lines.join('\n')}\n`)
    return '.env'
  }
  try {
    new Entry(SERVICE, plugin.id).setPassword(JSON.stringify(creds))
    return 'your OS keychain'
  } catch (cause) {
    throw new NamewireError('NOT_CONFIGURED', 'Could not save to the OS keychain.', {
      fix: 'Run `namewire login --env` to store the key in this folder’s .env file instead (keep it out of git).',
      cause,
    })
  }
}

export function forgetCredentials(plugin: Plugin) {
  try {
    new Entry(SERVICE, plugin.id).deletePassword()
  } catch {}
}

function keychainGet(id: string): Credentials | undefined {
  try {
    const raw = new Entry(SERVICE, id).getPassword()
    return raw ? (JSON.parse(raw) as Credentials) : undefined
  } catch {
    return undefined
  }
}

// ── Machine config ───────────────────────────────────────────────────────────

export interface GlobalConfig {
  /** Default domain: new projects get `<project>.<base>`. */
  base?: string
}

const globalPath = () => join(namewireHome(), 'config.json')

export async function readGlobalConfig(): Promise<GlobalConfig> {
  try {
    return JSON.parse(await readFile(globalPath(), 'utf8')) as GlobalConfig
  } catch {
    return {}
  }
}

export async function writeGlobalConfig(config: GlobalConfig) {
  await mkdir(dirname(globalPath()), { recursive: true })
  await writeFile(globalPath(), `${JSON.stringify(config, null, 2)}\n`)
}

// ── Project config ───────────────────────────────────────────────────────────

export interface ProjectConfig {
  domain?: string
  provider?: string
  target?: { id: string; project: string }
  /** npm packages that default-export a namewire provider or target plugin. */
  plugins?: string[]
}

const projectPath = (cwd: string) => join(cwd, 'domains.config.ts')

/** Node 22.18+ imports .ts natively (type stripping), so the config needs no build step. */
export async function readProjectConfig(cwd: string): Promise<ProjectConfig> {
  try {
    const url = `${pathToFileURL(projectPath(cwd)).href}?t=${Date.now()}`
    const mod = (await import(url)) as { default?: ProjectConfig }
    return mod.default ?? {}
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ERR_MODULE_NOT_FOUND') return {}
    throw new NamewireError('VALIDATION', 'domains.config.ts could not be read.', {
      cause: e,
      fix: 'Fix the syntax error in domains.config.ts, or delete it.',
    })
  }
}

export async function writeProjectConfig(cwd: string, config: ProjectConfig) {
  const body = JSON.stringify(config, null, 2).replace(/"([a-zA-Z_]\w*)":/g, '$1:')
  await writeFile(
    projectPath(cwd),
    `// Written by \`namewire connect\` to remember your choices. Only read when a command runs.\nexport default ${body}\n`,
  )
}
