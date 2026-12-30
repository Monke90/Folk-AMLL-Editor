import init from '@vendors/folk-core'

// Loads the Rust core (crates/folk-core, compiled to WebAssembly).
// Kept apart from ./native so the app entry can load it without importing the
// stores early, which would break their circular imports.

let nativeReady = false

/** Load the Rust core. Resolves to whether it loaded; never rejects. */
export async function initNativeCore(): Promise<boolean> {
  try {
    await init()
    nativeReady = true
  } catch (e) {
    console.error('Rust core failed to load, using the TypeScript converters.', e)
  }
  return nativeReady
}

export const isNativeCoreReady = () => nativeReady
