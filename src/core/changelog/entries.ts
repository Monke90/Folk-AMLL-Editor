/**
 * The changelog shown in Help → Changelog. Newest first. Each item is a short bold lead
 * sentence and a plain detail after it. Add an entry for every release; until a version is
 * released, leave its date out and it shows as "This build".
 *
 * Versions before 1.0.0 group the earlier updates by date.
 */
export interface ChangeItem {
  lead: string
  detail?: string
}
export interface ChangelogEntry {
  version: string
  /** ISO date; none for a version that isn't released yet */
  date?: string
  /** A few words on what the version is about */
  title: string
  highlights?: ChangeItem[]
  added?: ChangeItem[]
  changed?: ChangeItem[]
  fixed?: ChangeItem[]
  removed?: ChangeItem[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.1.8',
    date: '2027-01-02',
    title: 'SpotMatch and timer fixes',
    fixed: [
      {
        lead: 'SpotMatch selection count.',
        detail:
          'Unticking IDs now lowers the "selected" count every time, so the count always matches the ticks',
      },
      {
        lead: 'Timer spacing in Cyberpunk.',
        detail:
          "The percent and the song length no longer run into each other, and the time is never cut off with the style's wider font",
      },
    ],
    changed: [
      {
        lead: 'Quieter updates.',
        detail: 'Small fixes can now install on their own when you close the app, without a prompt',
      },
    ],
  },
  {
    version: '1.1.7',
    date: '2027-01-02',
    title: 'TTML only',
    changed: [
      {
        lead: 'TTML is the only save format.',
        detail:
          'New lyrics start as .ttml, and Save and Save As always write TTML. The old .alp project format is gone, along with its two settings. Other formats still come in through Import and go out through Export',
      },
    ],
  },
  {
    version: '1.1.6',
    date: '2027-01-02',
    title: 'Fix words while timing, and tidier styles',
    added: [
      {
        lead: 'Double-click a word in Time to fix its text.',
        detail:
          'The word turns into a text box right where it is. Enter or clicking away saves it, Esc cancels. Ctrl or ⌘ + double-click opens Split Word for it',
      },
    ],
    fixed: [
      {
        lead: 'The spectrogram bars and the waveform follow your colour.',
        detail:
          'They stayed black in system24 and red after leaving Cyberpunk; now they change with the accent and the style straight away',
      },
      {
        lead: 'Buttons match every style.',
        detail:
          'Switches and choice buttons are square in system24 and Cyberpunk. The spectrogram, Spicy Lyrics and AMLL options fill their rows, the Settings tabs and style cards sit in even rows, and the Genius row buttons are centred and no longer cover the words',
      },
      {
        lead: 'The player label no longer covers its buttons in system24.',
        detail:
          'The Reset all settings button shows its text again in system24, and menus and pop-ups in Liquid Glass are blurred again',
      },
    ],
  },
  {
    version: '1.1.5',
    date: '2027-01-01',
    title: 'Easier word splitting, and dragging in the desktop app',
    added: [
      {
        lead: 'Split words from the right-click menu.',
        detail:
          'Right-click between two letters of a word and choose Split here. Split word also splits it into syllables, into letters, or opens a window where you click between letters (or type |) to choose each cut',
      },
    ],
    fixed: [
      {
        lead: 'Dragging works in the desktop app on Windows.',
        detail:
          'Syllables and lines can be moved again. A file dropped on the window asks where to save the first time you save it',
      },
      {
        lead: 'Right-clicking a word opens Folk’s menu.',
        detail: 'Hold Shift, or select text in the word, for the browser’s own menu',
      },
    ],
  },
  {
    version: '1.1.4',
    date: '2027-01-01',
    title: 'Clean slow playback, Genius fixes and two new styles',
    added: [
      {
        lead: 'Get a Song.',
        detail:
          'Tools → Get a Song finds free songs on the Internet Archive and Jamendo (public domain and Creative Commons, each with its licence) or takes a link, and loads it into the player',
      },
      {
        lead: 'Fix lyrics from Genius.',
        detail:
          'With Compare on, click a highlighted word to use it, a struck-out word to remove it, or use a line’s buttons to fix it, add it, move it into place or remove it',
      },
      {
        lead: 'Two new styles: system24 and Cyberpunk.',
        detail:
          'A boxed text-interface look, and a neon HUD with cut corners and scanlines, each with its own fonts and colours',
      },
      {
        lead: 'Hold to drag syllables.',
        detail: 'In Edit, press and hold a syllable’s text, then drag it to another spot or line',
      },
      {
        lead: 'A handle on the spectrogram’s playhead.',
        detail: 'Drag the triangle at its foot to move through the song',
      },
    ],
    fixed: [
      {
        lead: 'Slowed-down playback sounds clean.',
        detail: 'Speed changes and jumps no longer crackle or click; the pitch stays the same',
      },
    ],
  },
  {
    version: '1.1.3',
    date: '2027-01-01',
    title: 'Covers for every song, and website updates',
    changed: [
      {
        lead: 'Discord shows the app icon by default.',
        detail: 'Pick Song cover under Large picture to show the album instead',
      },
    ],
    fixed: [
      {
        lead: 'Discord finds the cover for any song.',
        detail:
          'No Spotify ID or checklist needed: it uses the song’s title and artist from the lyrics, the audio file’s tags or the file names, and looks them up on Apple Music, Deezer and MusicBrainz',
      },
      {
        lead: 'Checklist covers match more songs.',
        detail: 'Songs with several artists, or “(feat. …)” in the title, now match',
      },
      {
        lead: 'The website stops offering the same update.',
        detail: 'It compares itself with the newest code, and shows the right version number',
      },
    ],
  },
  {
    version: '1.1.2',
    date: '2027-01-01',
    title: 'A second build of 1.1.1',
    changed: [{ lead: 'No changes.', detail: 'Built from the same code as 1.1.1' }],
  },
  {
    version: '1.1.1',
    date: '2027-01-01',
    title: 'Spectrogram on desktop, covers and smoother playback',
    changed: [
      {
        lead: 'Songs start at 10 % volume.',
        detail: 'Full volume was very loud; the volume you pick is remembered',
      },
      {
        lead: 'Emerald is the default accent.',
        detail: 'Pick another in Settings → Appearance',
      },
      {
        lead: 'The docked AMLL preview skips line blur.',
        detail: 'It was the costliest part at that size; the full preview keeps every effect',
      },
    ],
    fixed: [
      {
        lead: 'The spectrogram shows in the desktop app.',
        detail:
          'Its fast renderer’s helpers couldn’t load there, so it waited forever; they start from the page now, and a second renderer draws if they ever can’t',
      },
      {
        lead: 'Song covers load.',
        detail: 'In the checklist, the Discord preview and the player',
      },
      {
        lead: 'Discord shows the song’s cover.',
        detail: 'From the lyrics’ Spotify ID, or from the checklist',
      },
      {
        lead: 'Smooth playback with the preview open.',
        detail: 'The Spicy background and the time display no longer slow the whole app down',
      },
      {
        lead: 'Liquid Glass keeps the gap before the right-hand panels.',
        detail: 'The Time view’s panel and the preview no longer run into the ribbon',
      },
      {
        lead: 'Loading a song no longer resets the volume to full.',
      },
      {
        lead: 'Desktop saves are safer.',
        detail: 'A file is written in full before it replaces the old one',
      },
      {
        lead: 'Unsaved work comes back more reliably.',
        detail: 'A browser save that fails is tried again',
      },
      {
        lead: 'Odd saved Discord settings no longer break Settings → Discord.',
      },
    ],
  },
  {
    version: '1.1.0',
    date: '2027-01-01',
    title: 'Liquid Glass, Discord presence and autosave',
    highlights: [
      {
        lead: 'Liquid Glass.',
        detail:
          'A new style in Settings → Appearance: frosted glass panels over a flowing background',
      },
      {
        lead: 'Discord Rich Presence, your way.',
        detail:
          'Settings → Discord shows a live preview of your activity, with privacy presets, pictures, timer, text for each mode and a Get Tool button',
      },
      {
        lead: 'Sign in with Discord in the desktop app.',
        detail: 'Your TTML checklist syncs there too, not only on the website',
      },
      {
        lead: 'Nothing gets lost anymore.',
        detail:
          'Your work is saved every 5 seconds, and unsaved work comes back after a crash or a closed tab',
      },
      {
        lead: 'No more "let this site edit the file" prompt.',
        detail:
          'Opening a file just opens it. The desktop app opens and saves through its own dialogs and never asks',
      },
      {
        lead: 'Background pictures look right.',
        detail:
          'Panels turn see-through over your picture, and the blur is a percentage, 100 % by default',
      },
      {
        lead: 'A new playback speed popover.',
        detail: 'Presets from 0.5× to 2×, fine 0.05× steps and a reset',
      },
      {
        lead: 'This changelog.',
        detail: 'Every update in one place, inside the editor',
      },
    ],
    changed: [
      {
        lead: 'The side panel is a rounded card.',
        detail:
          'It lines up with the ribbon and the player, and the Settings tab bar is rounded too',
      },
      {
        lead: 'The right-hand panels sit below the top bar.',
        detail: 'Now timing and Genius get the same gap as the ribbon',
      },
      {
        lead: 'Autosave interval is in seconds.',
        detail:
          'Change it in Settings → General; the "Request write permission on open" setting is gone',
      },
    ],
    added: [
      {
        lead: 'Hide when idle.',
        detail: 'Discord stops showing your activity after a while without edits or playback',
      },
      {
        lead: 'Drop files on the desktop app.',
        detail: 'Lyric files and songs dropped on the window open straight away',
      },
    ],
    fixed: [
      {
        lead: 'The Discord logo shows again.',
        detail: 'The sign-in button had a blank icon',
      },
      {
        lead: 'Nothing peeks out above the Settings tab bar.',
        detail: 'It now sticks flush to the top while you scroll',
      },
      {
        lead: 'The background picture’s drop zone text is centred.',
        detail: '"Choose or drop an image" no longer sits to one side',
      },
      {
        lead: 'Autosave only saves when something changed.',
        detail: 'It used to treat every file as changed',
      },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-31',
    title: 'The desktop app',
    highlights: [
      {
        lead: 'Install Folk as an app.',
        detail: 'A white, branded installer for Windows, plus builds for Mac and Linux',
      },
      {
        lead: 'The app updates itself.',
        detail: 'It checks for new versions and installs them with one click, no downloads',
      },
      {
        lead: 'Japanese romanization no longer freezes the page.',
        detail: 'Romanizing a Japanese TTML now runs in the background',
      },
      {
        lead: 'Big lyric files stay fast.',
        detail: 'The Edit and Time views only draw the lines on screen',
      },
      {
        lead: 'Translation and romanization as lines.',
        detail: 'They show under each line like in Spicy Lyrics, instead of input boxes',
      },
    ],
    changed: [
      {
        lead: 'Menus have a new look.',
        detail: 'Smooth animations, and right-click menus have more options',
      },
      {
        lead: 'Settings are split into tabs.',
        detail: 'General, Appearance, Editing, Preview, Linter, Services and About',
      },
      {
        lead: 'New Appearance and About tabs.',
        detail: 'Appearance shows a live preview of the editor in your accent color',
      },
      {
        lead: 'Checklist songs from a Spotify link.',
        detail: 'Paste a link and the title, artist and cover fill in',
      },
    ],
    fixed: [
      {
        lead: 'Spectrogram scrolling is smooth.',
        detail: 'It no longer stutters on long songs',
      },
      {
        lead: 'Tidier player and taller Time panels.',
        detail: 'Player buttons are grouped, and the Time view uses the free space',
      },
    ],
  },
  {
    version: '0.9',
    date: '2026-12-30',
    title: 'Lint, two previews and new lyric sources',
    highlights: [
      {
        lead: 'Lint checks from the Spicy Lyrics guides.',
        detail:
          'Warnings, errors and info in the title bar open the full list, with hints under the words they are about',
      },
      {
        lead: 'Two lyric previews.',
        detail: 'Spicy Lyrics by default, and an Apple Music-style renderer, both customizable',
      },
      {
        lead: 'Compare with Genius.',
        detail: 'A Genius lyrics panel on the right, with the lines that differ marked',
      },
      {
        lead: 'More places to get lyrics.',
        detail: 'lrc.red (Apple Music TTMLs, AI syncs marked) and Lyrically',
      },
      {
        lead: 'Translate and romanize properly.',
        detail:
          'Several translation services with your own key, more accurate romanization with colourful Latin letters, and Japanese segmentation',
      },
    ],
    added: [
      { lead: 'A progress tracker in the ribbon.', detail: 'Lines and words synced so far' },
      {
        lead: 'SpotMatch.',
        detail:
          'Finds other Spotify IDs for the same song, with a minimum match and an exact toggle',
      },
      { lead: 'TTML Review mode.', detail: 'Raise flags on a TTML for someone to fix' },
      { lead: 'FLAC audio.', detail: 'Fetch a song’s audio in FLAC' },
      {
        lead: 'Shortcut settings with an animated keyboard.',
        detail: 'See every shortcut on a keyboard and change them',
      },
      {
        lead: 'Sign in with Discord.',
        detail: 'Your TTML checklist is saved to your account',
      },
    ],
    changed: [
      { lead: 'New Syllabify and Metadata panels.', detail: 'Easier splitting and metadata' },
      {
        lead: 'New Open, Edit, Tools and Help menus.',
        detail: 'And a friendlier screen when there are no lines yet',
      },
      { lead: 'An updated spectrogram.', detail: 'Clearer and quicker' },
    ],
    removed: [
      { lead: 'Voice detection.', detail: 'It was unreliable' },
      { lead: 'Syllable attributes.' },
    ],
  },
  {
    version: '0.8',
    date: '2026-11-01',
    title: 'Comments and the Spicy preview',
    highlights: [
      { lead: 'Comments on lines and syllables.', detail: 'Leave notes while you sync' },
      {
        lead: 'The preview uses the Spicy Lyrics renderer.',
        detail: 'See lyrics the way Spicy Lyrics shows them',
      },
    ],
    added: [
      { lead: 'Rename from the title bar.', detail: 'Double-click the file name to rename it' },
    ],
    changed: [
      {
        lead: 'The title bar logo follows the theme.',
        detail: 'Light on dark, dark on light, and the title bar is slightly larger',
      },
    ],
  },
  {
    version: '0.7',
    date: '2026-10-31',
    title: 'A new look',
    highlights: [
      {
        lead: 'The editor is redesigned.',
        detail: 'A studio palette with an amber accent, a new title bar and a new ribbon',
      },
      {
        lead: 'A timing helper panel.',
        detail: 'The syllable you are timing and its shortcuts, next to the lines',
      },
      {
        lead: 'A new player.',
        detail: 'A bar-style spectrogram band with the syllables underneath',
      },
      {
        lead: 'Romanize from the ribbon.',
        detail: 'Genius romanization first, then the built-in one',
      },
    ],
    changed: [
      {
        lead: 'Rounder, clearer controls.',
        detail:
          'Rounded side panel tabs, lighter toggles, joined split buttons and a speed popover',
      },
    ],
  },
  {
    version: '0.6',
    date: '2026-10-28',
    title: 'Importing and syllables',
    highlights: [
      {
        lead: 'One import screen.',
        detail: 'Every way to bring lyrics in, in a side panel',
      },
      {
        lead: 'Word splits match Spicy Lyrics.',
        detail: 'In both the prosodic and the Silabeador engines',
      },
    ],
    fixed: [
      {
        lead: 'Em dashes stay with their word.',
        detail: 'Splitting syllables no longer cuts them off',
      },
      {
        lead: 'Faster with many lines.',
        detail: 'Translation and romanization boxes only show on the selected line',
      },
    ],
  },
  {
    version: '0.5',
    date: '2026-10-27',
    title: 'Syllable blocks and songwriters',
    highlights: [
      {
        lead: 'Syllable blocks on the spectrogram.',
        detail: 'Drag syllables right on top of the sound',
      },
      { lead: 'Fetch songwriters.', detail: 'Fill in who wrote the song in one click' },
    ],
    fixed: [
      {
        lead: 'TTML files with empty background parts open.',
        detail: 'They used to fail to load',
      },
      { lead: 'Metadata is kept correctly.' },
    ],
  },
  {
    version: '0.4',
    date: '2026-10-19',
    title: 'Discord and high performance',
    highlights: [
      {
        lead: 'Discord Rich Presence.',
        detail: 'Show what you are working on in Discord, in the desktop app',
      },
      {
        lead: 'High performance mode.',
        detail: 'Lets the desktop app use more of your computer, including the graphics card',
      },
    ],
  },
  {
    version: '0.3',
    date: '2026-10-18',
    title: 'Folk AMLL Editor',
    highlights: [
      { lead: 'Folk AMLL Editor.', detail: 'The editor gets its own name and look' },
      { lead: 'An Import lyrics dialog.', detail: 'Replaces "From text…"' },
      {
        lead: 'A Metadata side panel.',
        detail: 'With a songwriters field and Genius lookups',
      },
    ],
  },
  {
    version: '0.2',
    date: '2026-10-17',
    title: 'The spectrogram view region',
    highlights: [
      {
        lead: 'Move around the song from the waveform.',
        detail: 'The spectrogram’s view region shows on the waveform, replacing the line handles',
      },
    ],
    fixed: [
      {
        lead: 'Side panel tabs keep their font.',
        detail: 'With two or more tabs open, the labels used the wrong font',
      },
    ],
  },
  {
    version: '0.1',
    date: '2026-08-16',
    title: 'Syllables on the spectrogram',
    highlights: [
      {
        lead: 'Drag syllables on the spectrogram.',
        detail: 'Blocks snap to their neighbours as you move them',
      },
      { lead: 'Click the ruler to seek.', detail: 'Jump anywhere in the song' },
      { lead: 'Zoom handles.', detail: 'Zoom the spectrogram from the waveform' },
    ],
  },
]
