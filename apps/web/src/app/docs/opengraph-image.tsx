import { shareImage } from '@/features/site/share-image'

export const alt = 'namewire docs: install, commands and setup'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return shareImage({
    title: 'namewire docs',
    subtitle: 'Install, every command and flag, provider setup and the MCP server.',
  })
}
