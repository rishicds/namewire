import { shareImage } from '@/features/site/share-image'

export const alt = 'The namewire design system: tokens, themes and components'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({
    title: 'The namewire design system',
    subtitle: 'Tokens, themes, components, Lottie and the mascot, live.',
  })
}
