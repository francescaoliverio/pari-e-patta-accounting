import { ICON_PATHS } from './icon-paths.ts'

export type IconName = keyof typeof ICON_PATHS

/** Same names as the sizes of the text. `m` is for an icon with words or in a row, `l` for one on its own, `xl` for the area of the files. */
export type IconSize = 'm' | 'l' | 'xl'

const PIXELS: Record<IconSize, number> = { m: 16, l: 20, xl: 24 }

/** Draws an icon in the color of the text around it. It is only a decoration: the words are always next to it, or in the name of the button. */
export function Icon({ name, size = 'm' }: { name: IconName; size?: IconSize }) {
  return (
    <svg width={PIXELS[size]} height={PIXELS[size]} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}
