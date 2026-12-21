import { appIcon } from '@/features/site/app-icon'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

/** Home-screen icon: the planet mark, white on black. */
export default function AppleIcon() {
  return appIcon(180)
}
