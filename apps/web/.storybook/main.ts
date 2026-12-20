import { defineMain } from '@storybook/nextjs-vite/node'
import tailwindcss from '@tailwindcss/vite'
import { defaultClientConditions } from 'vite'

export default defineMain({
  framework: '@storybook/nextjs-vite',
  stories: ['../src/**/*.stories.tsx'],
  // The framework reads the `@/` alias from tsconfig. Tailwind v4 runs as a Vite plugin here
  // (Next uses the turbopack loader), and `@rishicds/namewire-core` resolves to its TypeScript source,
  // like `next.config.ts` and `vitest.config.ts` do.
  viteFinal: (config) => ({
    ...config,
    plugins: [...(config.plugins ?? []), tailwindcss()],
    resolve: { ...config.resolve, conditions: ['@namewire/source', ...defaultClientConditions] },
  }),
})
