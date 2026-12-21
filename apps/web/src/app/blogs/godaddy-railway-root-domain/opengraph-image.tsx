import { postBySlug } from '@/features/blog/posts'
import { shareImage } from '@/features/site/share-image'

const post = postBySlug('godaddy-railway-root-domain') as NonNullable<ReturnType<typeof postBySlug>>

export const alt = post.title
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({ title: post.title, subtitle: post.description })
}
