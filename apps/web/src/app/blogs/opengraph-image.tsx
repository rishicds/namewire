import { shareImage } from '@/features/site/share-image'

export const alt = 'namewire guides'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({
    title: 'Guides',
    subtitle: 'Step-by-step guides for connecting a domain to where your site runs.',
  })
}
