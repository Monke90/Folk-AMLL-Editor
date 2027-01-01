import { useLocalStorage } from '@vueuse/core'

import { type Rgb, resolveColor, rgbCss } from '@core/theme/resolveColor'

/** The picture behind the AMLL preview, shrunk and kept in the browser between visits */
export const amllCover = useLocalStorage('folk-amll-cover', '')

/** Shrinks a picked image to at most 512 px so it fits in browser storage */
export async function setCoverFromFile(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  amllCover.value = canvas.toDataURL('image/jpeg', 0.85)
}

/** Without a cover, a blend of the app's accent colours stands in for one */
export function accentCover(): string {
  // Styles write these in several colour formats; the canvas gets them as plain RGB
  const color = (name: string, fallback: string) => {
    const hex = fallback.match(/[0-9a-f]{2}/gi)!.map((h) => parseInt(h, 16))
    return rgbCss(resolveColor(`var(${name}, ${fallback})`, hex as Rgb))
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color('--p-primary-900', '#3b1d06')
  ctx.fillRect(0, 0, 256, 256)
  const blobs: [string, number, number, number][] = [
    [color('--p-primary-500', '#d97706'), 60, 70, 150],
    [color('--p-primary-700', '#92400e'), 200, 90, 130],
    [color('--p-primary-300', '#fcd34d'), 150, 210, 120],
    [color('--p-surface-800', '#27272a'), 30, 230, 110],
  ]
  for (const [c, x, y, r] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, c)
    g.addColorStop(1, 'transparent')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
  }
  return canvas.toDataURL('image/png')
}
