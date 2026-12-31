# wasm-spectrogram

WebAssembly package for audio spectrogram redering.

Source: <https://github.com/apoint123/wasm-spectrogram>  
Licensed under MIT.

This build adds log and mel frequency scales and a top-frequency limit
(`frequency_scale` and `max_freq` on `SpectrogramConfig`). It was taken from
spicylyrics/ttml-tool's copy of the same package (`src/modules/spectrogram/vendor`).
