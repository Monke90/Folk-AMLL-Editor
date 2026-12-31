// An optional background image behind the editor. The picture is shrunk and stored in this
// browser on its own (it is too big for the preferences); how strongly it shows and its blur
// are preferences.
import { useLocalStorage } from '@vueuse/core'

const MAX_SIDE = 1920

/** The image as a data URL, or '' for none */
export const backdropImage = useLocalStorage('folk-app-backdrop', '')

/** Shrinks a picked image to at most MAX_SIDE px and stores it. Throws if it cannot be read. */
export async function setBackdropFromFile(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const url = canvas.toDataURL('image/jpeg', 0.85)
  try {
    backdropImage.value = url
  } catch {
    // Browser storage full: try a smaller copy
    backdropImage.value = canvas.toDataURL('image/jpeg', 0.6)
  }
}

export function clearBackdrop() {
  backdropImage.value = ''
}
