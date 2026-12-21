import { shareImage } from '@/features/site/share-image'

export const alt = 'Contact namewire'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({
    title: 'Contact',
    subtitle: 'Questions, bugs, security reports and privacy requests.',
  })
}
