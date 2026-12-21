import { shareImage } from '@/features/site/share-image'

export const alt = 'namewire terms of use'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({
    title: 'Terms of use',
    subtitle: 'You approve every change. Free, open source, no warranty.',
  })
}
