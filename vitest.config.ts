import { defineConfig } from 'vitest/config'

// Workspace packages resolve to their TypeScript source via the `@domainkit/source`
// export condition, so tests never need a build first.
export default defineConfig({
  resolve: { conditions: ['@domainkit/source'] },
  ssr: { resolve: { conditions: ['@domainkit/source'] } },
  test: {
    include: ['packages/**/test/**/*.test.ts'],
  },
})
