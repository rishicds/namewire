#!/usr/bin/env node
import { REPO_URL } from '@rishicds/namewire-core'
import { defineCommand, runMain } from 'citty'
import pc from 'picocolors'
import { banner, link } from './ui.ts'
import { VERSION } from './version.ts'

const main = defineCommand({
  meta: {
    name: 'namewire',
    version: VERSION,
    description: 'Connect any domain to any website. Every change is shown first and needs a yes.',
  },
  subCommands: {
    connect: () => import('./commands/connect.ts').then((m) => m.default),
    login: () => import('./commands/login.ts').then((m) => m.default),
    status: () => import('./commands/status.ts').then((m) => m.default),
    'set-base': () => import('./commands/set-base.ts').then((m) => m.default),
    move: () => import('./commands/move.ts').then((m) => m.default),
    disconnect: () => import('./commands/disconnect.ts').then((m) => m.default),
    undo: () => import('./commands/undo.ts').then((m) => m.default),
    doctor: () => import('./commands/doctor.ts').then((m) => m.default),
    mcp: () => import('./commands/mcp.ts').then((m) => m.default),
  },
})

// Banner on open and a one-line star ask on exit, both on stderr so pipes stay clean;
// never in --json, in the MCP server (stdout is the protocol) or CI.
const args = process.argv.slice(2)
const human = !args.includes('--json') && args[0] !== 'mcp' && !process.env.CI
if (human && process.stderr.isTTY && !args.some((a) => a === '--version' || a === '-v')) {
  process.stderr.write(banner(VERSION))
}
// NAMEWIRE_NO_PROMO=1 turns the star ask off.
if (human && !process.env.NAMEWIRE_NO_PROMO) {
  process.once('exit', () =>
    process.stderr.write(
      `\n  ${pc.yellow('★')} Like namewire? Star it on GitHub: ${pc.cyan(link(REPO_URL))}\n\n`,
    ),
  )
}

runMain(main)
