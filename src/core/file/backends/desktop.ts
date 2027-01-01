import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'

import { extractDotExts } from '../shared'
import { type FileBackendPickerAccept, defineFileBackend } from '../types'

/**
 * Files in the desktop app: native Open and Save dialogs, and reads and writes done by the
 * app itself (src-tauri/src/files.rs). Unlike the browser's file access, this never asks
 * "let this site edit the file?", so saving and autosaving just work.
 */
interface DesktopFileHandle {
  /** Empty for a file dropped on the window on Windows: the page gets no path */
  path: string
  name: string
}
interface PickedFile {
  path: string
  name: string
}

const filters = (types: FileBackendPickerAccept[]) =>
  types
    .map((t) => ({
      name: t.description,
      extensions: extractDotExts(t).map((e) => e.replace(/^\./, '')),
    }))
    .filter((f) => f.extensions.length)

const aborted = () => new Error('The user aborted a request.')

async function readPicked(file: PickedFile) {
  const bytes = await invoke<ArrayBuffer>('file_read', { path: file.path })
  return {
    handle: { path: file.path, name: file.name },
    filename: file.name,
    blob: new File([bytes], file.name),
  }
}

async function writeTo(handle: DesktopFileHandle, blob: Blob) {
  const body = new Uint8Array(await blob.arrayBuffer())
  await invoke('file_write', body, { headers: { 'x-folk-path': encodeURIComponent(handle.path) } })
  return handle.name
}

export const desktopBackend = defineFileBackend<DesktopFileHandle>({
  async read(_id, types) {
    const file = await invoke<PickedFile | null>('file_pick_open', { filters: filters(types) })
    if (!file) throw aborted()
    return await readPicked(file)
  },
  // The app can always write the files it opened; a dropped file first needs a place
  async askForWritePermission(handle) {
    return !!handle.path
  },
  async write(handle, blob) {
    if (!handle.path) {
      const ext = handle.name.split('.').pop() ?? ''
      const file = await invoke<PickedFile | null>('file_pick_save', {
        filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : [],
        suggestedName: handle.name,
      })
      if (!file) throw aborted()
      // Saves after this one go to the same place
      handle.path = file.path
      handle.name = file.name
    }
    return await writeTo(handle, blob)
  },
  async writeAs(_id, types, suggestedBaseName, blobGenerator) {
    const [dotExt = ''] = extractDotExts(...types)
    const file = await invoke<PickedFile | null>('file_pick_save', {
      filters: filters(types),
      suggestedName: `${suggestedBaseName}${dotExt}`,
    })
    if (!file) throw aborted()
    const blob = await blobGenerator(file.name)
    const handle = { path: file.path, name: file.name }
    await writeTo(handle, blob)
    return { handle, filename: file.name, blob }
  },
  adapters: {
    // On macOS and Linux the app catches dropped files itself and hands them over through
    // onLaunchFile. On Windows that is off so dragging inside the page works, and the
    // file arrives here, without its path.
    async dragDrop(e: DragEvent) {
      if (!navigator.userAgent.includes('Windows')) return null
      const file = e.dataTransfer?.files[0]
      if (!file) return null
      return { handle: { path: '', name: file.name }, filename: file.name, blob: file }
    },
  },
  onLaunchFile(callback) {
    void listen<PickedFile[]>('folk-file-drop', async ({ payload }) => {
      const [file] = payload
      if (file) callback(await readPicked(file))
    })
  },
})
