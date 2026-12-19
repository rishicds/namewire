import { shareImage } from '@/features/site/share-image'

export const alt = 'namewire: point any domain at any site'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({
    title: 'Point any domain at any site',
    subtitle: 'See every change first. Nothing moves until you say yes.',
  })
}
