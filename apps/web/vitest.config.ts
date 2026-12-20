import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    conditions: ['@namewire/source'],
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Tests run server-side, which resolves through `ssr`: point it at source too, so no build is needed.
  ssr: { resolve: { conditions: ['@namewire/source'] } },
  test: { include: ['src/**/*.test.ts'] },
})
