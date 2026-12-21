import { appIcon } from '@/features/site/app-icon'

/** PNG sizes the web app manifest asks for when installing (`/icon1/192`, `/icon1/512`); the tab uses icon.svg. */
export function generateImageMetadata() {
  return [192, 512].map((px) => ({
    id: String(px),
    contentType: 'image/png',
    size: { width: px, height: px },
  }))
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  return appIcon(Number(await id))
}
