import { shareImage } from '@/features/site/share-image'

export const alt = 'Connect your domain to your site with namewire'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({
    title: 'Connect your domain in a few clicks',
    subtitle: 'Pick your site, pick your domain, approve one plan. No DNS knowledge needed.',
  })
}
