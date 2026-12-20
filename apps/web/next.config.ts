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
      '@rishicds/namewire-core/node': '../../packages/core/src/node.ts',
      '@rishicds/namewire-core': '../../packages/core/src/index.ts',
      '@rishicds/namewire-provider-cloudflare': '../../packages/providers/cloudflare/src/index.ts',
      '@rishicds/namewire-provider-porkbun': '../../packages/providers/porkbun/src/index.ts',
      '@rishicds/namewire-provider-spaceship': '../../packages/providers/spaceship/src/index.ts',
      '@rishicds/namewire-provider-godaddy': '../../packages/providers/godaddy/src/index.ts',
      '@rishicds/namewire-provider-namecheap': '../../packages/providers/namecheap/src/index.ts',
      '@rishicds/namewire-provider-hostinger': '../../packages/providers/hostinger/src/index.ts',
      '@rishicds/namewire-target-vercel': '../../packages/targets/vercel/src/index.ts',
      '@rishicds/namewire-target-netlify': '../../packages/targets/netlify/src/index.ts',
      '@rishicds/namewire-target-fly': '../../packages/targets/fly/src/index.ts',
      '@rishicds/namewire-target-server': '../../packages/targets/server/src/index.ts',
    },
  },
}

export default config
