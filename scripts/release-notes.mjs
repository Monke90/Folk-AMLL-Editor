// Prints the release notes for one version, from the in-app changelog
// (src/core/changelog/entries.ts), as Markdown for the GitHub release and the update prompt.
//   node --experimental-strip-types scripts/release-notes.mjs 1.2.0 [--silent]
// A silent release starts with "[silent]: #": a Markdown link definition, so it shows nothing
// on GitHub, while installed apps see the [silent] mark and install it quietly on close.
import { CHANGELOG } from '../src/core/changelog/entries.ts'

const version = (process.argv[2] ?? '').replace(/^v/, '')
const silent = process.argv.includes('--silent')
const entry = CHANGELOG.find((e) => e.version === version)

const sections = [
  ['highlights', 'Highlights'],
  ['added', 'New'],
  ['changed', 'Changed'],
  ['fixed', 'Fixed'],
  ['removed', 'Removed'],
]
const lines = []
if (silent) lines.push('[silent]: #', '')
if (entry) {
  lines.push(`**${entry.title}**`, '')
  for (const [key, label] of sections) {
    const items = entry[key]
    if (!items?.length) continue
    lines.push(`**${label}**`)
    for (const { lead, detail } of items) lines.push(`- ${lead}${detail ? ` ${detail}.` : ''}`)
    lines.push('')
  }
} else {
  lines.push('Small fixes and improvements.', '')
}
lines.push(
  'Download the installer for your system below. Once installed, Folk AMLL Editor updates itself.',
)
process.stdout.write(lines.join('\n') + '\n')
