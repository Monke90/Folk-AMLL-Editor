// Stand-in for `coreCreate` from src/states/stores/core.ts, used by the parity
// check so the TypeScript converters load without the UI. Keep the defaults
// in step with that file.
const newLine = (attrs = {}) => ({
  startTime: 0,
  endTime: 0,
  syllables: [],
  ignoreInTiming: false,
  bookmarked: false,
  translation: '',
  romanization: '',
  background: false,
  duet: false,
  connectNext: false,
  ...attrs,
  id: '',
})

const newSyllable = (attrs = {}) => ({
  startTime: 0,
  endTime: 0,
  text: '',
  romanization: '',
  placeholdingBeat: 0,
  currentplaceholdingBeat: 0,
  bookmarked: false,
  ...attrs,
  id: '',
})

export const coreCreate = { newLine, newSyllable }
