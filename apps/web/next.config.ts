import type { NextConfig } from 'next'

const config: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'] },
    },
    // Turbopack has no custom export conditions, so point `@rishicds/namewire-core` straight at its
    // TypeScript source (the `@namewire/source` condition everywhere else). No core build needed.
    resolveAlias: {
      '@rishicds/namewire-core': '../../packages/core/src/index.ts',
    },
  },
}

export default config
