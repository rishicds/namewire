import { shareImage } from '@/features/site/share-image'

export const alt = 'namewire privacy policy'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({
    title: 'Privacy policy',
    subtitle: 'What namewire stores, why, and how to remove it. Nothing sold.',
  })
}
