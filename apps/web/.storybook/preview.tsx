import type { Preview } from '@storybook/nextjs-vite'
import '../src/app/globals.css'
import { DEFAULT_MODE, DEFAULT_THEME, THEMES } from '../src/design-system/theme'

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Accent theme',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: THEMES.map((t) => ({ value: t.id, title: t.label })),
        dynamicTitle: true,
      },
    },
    mode: {
      description: 'Light or dark',
      toolbar: {
        title: 'Mode',
        icon: 'contrast',
        items: [
          { value: 'dark', title: 'Dark', icon: 'moon' },
          { value: 'light', title: 'Light', icon: 'sun' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: DEFAULT_THEME, mode: DEFAULT_MODE, backgrounds: { value: 'black' } },
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true },
    backgrounds: {
      options: {
        black: { name: 'Black', value: '#000000' },
        paper: { name: 'Paper', value: '#ffffff' },
      },
    },
    controls: { matchers: { color: /(background|color)$/i } },
  },
  decorators: [
    (Story, { globals }) => {
      // On <html>, like the app's pre-paint script, so components that read it (the accent
      // picker) agree with what is shown. The wrapper paints the theme's own background.
      const html = document.documentElement
      html.setAttribute('data-theme', globals.theme ?? DEFAULT_THEME)
      if (globals.mode === 'light') html.setAttribute('data-mode', 'light')
      else html.removeAttribute('data-mode')
      return (
        <div className="min-h-dvh bg-bg p-8 font-sans text-fg">
          <Story />
        </div>
      )
    },
  ],
}

export default preview
