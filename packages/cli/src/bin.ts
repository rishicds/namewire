#!/usr/bin/env node
import { defineCommand, runMain } from 'citty'
import { VERSION } from './version.ts'

const main = defineCommand({
  meta: {
    name: 'domainkit',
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

runMain(main)
