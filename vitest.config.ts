import { defineConfig } from 'vitest/config'

// Workspace packages resolve to their TypeScript source via the `@namewire/source`
// export condition, so tests never need a build first.
export default defineConfig({
  resolve: { conditions: ['@namewire/source'] },
  ssr: { resolve: { conditions: ['@namewire/source'] } },
  test: {
    include: ['packages/**/test/**/*.test.ts'],
    // Never count test runs or ask the registry for updates; spawned CLIs inherit this too.
    env: { NAMEWIRE_TELEMETRY: '0', NO_UPDATE_NOTIFIER: '1' },
  },
})
