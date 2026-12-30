import type { Translations } from '../i18n-types'

const consoleArt = `
╭──────────╮       ╶╴    ┌─╴  ╶─┐┌─┐    ┌─┐      ┌─────┐    ┌─┐┌─┐
│ ━━━━━━   │      ╱  ╲   │  ╲╱  ││ │    │ │      │ ┌───┘    │ │└─┘┌─┐
│   ━━━━━  │     ╱ ╱╲ ╲  │ ╷  ╷ ││ │    │ │      │ └──┐ ╭───┘ │┌─┐│ └┐╭─────╮╭───┐
│ |> ━━━ • │    ╱ ╶──╴ ╲ │ │╲╱│ ││ │    │ │      │ ┌──┘ │ ╭─╮ ││ ││ ┌┘│ ╭─╮ ││ ┌─┘
│   ━━━━━  │   ╱ ╱    ╲ ╲│ │  │ ││ └───┐│ └───┐  │ └───┐│ ╰─╯ ││ ││ └┐│ ╰─╯ ││ │
╰──────────╯   ─╴      ╶─└─┘  └─┘└─────┘└─────┘  └─────┘╰─────┘└─┘╰──┘╰─────╯└─┘

Welcome to AMLL Editor!

Project URL: https://github.com/amll-dev/amll-editor
             Licensed under AGPLv3 only

Related projects: AMLL Homepage  https://amll.dev/
                  AMLL TTML DB   https://db.amll.dev/
                  AMLL TTML Tool https://tool.amll.dev/

Please note: DevTools, plugins, and user scripts may have a significant negative impact on performance.
`.trim()

const en = {
  editor: {
    context: {
      shared: {
        copy: 'Copy',
        cut: 'Cut',
        paste: 'Paste',
      },
      blank: {
        insertLine: 'Insert line',
      },
      betweenLines: {
        insertLine: 'Insert line here',
      },
      line: {
        toggleDuet: 'Duet',
        toggleBackground: 'Background',
        combineLines: 'Combine lines',
        insertLineAbove: 'Insert line above',
        insertLineBelow: 'Insert line below',
        duplicateLine: 'Duplicate line',
        deleteLine: 'Delete line',
      },
      syllable: {
        insertSylBefore: 'Insert syllable before',
        insertSylAfter: 'Insert syllable after',
        breakLineAtSyl: 'Split line here',
        deleteSyl: 'Delete syllable',
      },
    },
    timingHelper: {
      nowTiming: 'Now timing',
      nothingSelected: 'Select a syllable to see its timing here',
      hotkeys: 'Hotkeys',
    },
    dragGhost: {
      copyLine: 'Copy line{{s}}',
      moveLine: 'Move line{{s}}',
      copySyllable: 'Copy syllable{{s}}',
      moveSyllable: 'Move syllable{{s}}',
    },
    emptyTip: {
      title: {
        noLines: 'No lyric lines',
        allLinesEmpty: 'All lyric lines are empty',
      },
      detail: {
        goLoadOrCreate: 'Use the “Open” menu to load content, or right-click to insert a new line',
        goLoadOrEdit: 'Use the “Open” menu to load content, or edit in lyrics view',
      },
    },
    line: {
      index: 'Line number',
      indexDbClickToToogleIgnore: 'Double-click to toggle timeline ignore status',
      bookmark: 'Bookmark',
      duet: 'Duet',
      background: 'Background',
      applyRomanToSyl: 'Apply to syllable romanization',
      generateRomanFromSyl: 'Generate from syllable romanization',
      startTime: 'Line start time',
      endTime: 'Line end time',
      endTimeClickToConnect: 'Click to toggle connect end time',
      endTimeDbClickToEdit: 'Double-click to edit',
      connectNext: 'Connect end time to next line',
      continueToNextLine: 'Extend end time to next line',
      addSyllable: 'Add syllable',
      fields: {
        trans: 'Line translation',
        roman: 'Line romanization',
      },
    },
    syllable: {
      startTime: 'Syllable start time',
      endTime: 'Syllable end time',
    },
  },
  titlebar: {
    open: 'Open',
    openTip: 'Open File',
    openMenu: {
      project: 'Project',
      ttml: 'TTML file',
      pasteTTML: 'Paste TTML',
      importLyrics: 'Import lyrics...',
      importFromOtherFormats: 'Other formats...',
      blank: 'Blank project',
    },
    save: 'Save',
    saveTip: 'Save File',
    rename: 'File name',
    renameTip: 'Double-click to rename. The next save asks where to put the file.',
    saveMenu: {
      saveAs: 'Save As...',
      exportToProject: 'Export as project file',
      exportToTTML: 'Export as TTML file',
      copyTTML: 'Copy TTML',
      exportToOtherFormats: 'Export',
    },
    preferences: 'Settings',
    undo: 'Undo',
    redo: 'Redo',
    editMenu: 'Edit',
    toolsMenu: 'Tools',
    helpMenu: 'Help',
    settings: 'Settings',
    renameFile: 'Rename file',
    keyboardShortcuts: 'Keyboard shortcuts',
    compatibility: 'Compatibility report',
    about: 'About',
    issues: {
      warnings: 'Warnings: {0}',
      errors: 'Errors: {0}',
      info: 'Info: {0}',
    },
    timerTip: 'Time spent on this file',
    view: {
      content: 'Edit',
      timing: 'Time',
      preview: 'Preview',
    },
    saveStatus: {
      compatMode: 'Compatibility mode',
      permissionNotGranted: 'Write permission not granted',
      savedAt: 'Saved at {0|time}',
    },
    menu: {
      newLyrics: 'New lyrics',
      newWindow: 'New window',
      openLyrics: 'Open lyrics...',
      openFromClipboard: 'Open TTML from clipboard',
      saveLyrics: 'Save lyrics',
      restoreHistory: 'Restore from history...',
      copyTTML: 'Save TTML to clipboard',
      metadataEditor: 'Metadata editor',
      importLyrics: 'Import lyrics',
      importSearch: 'Paste or search lyrics...',
      importText: 'From plain text...',
      importOther: 'From another format...',
      exportLyrics: 'Export lyrics',
      exportTTML: 'TTML file',
      exportProject: 'Folk project file',
      find: 'Find',
      replace: 'Replace',
      selectAllLines: 'Select all lines',
      deselectAll: 'Deselect all',
      invertSelection: 'Invert line selection',
      selectMatching: 'Select words matching selection',
      deleteWords: 'Delete selected words',
      timeShift: 'Time shift...',
      timeStretch: 'Time stretch...',
      editMetadata: 'Edit lyrics metadata',
      autoSegment: 'Auto segment...',
      syncLineTimes: 'Sync line timestamps',
      syncLineTimesDone: 'Line times now match their words',
      syncLineTimesDetail: '{0} line{{s}} changed',
      autoDuet: 'Auto duet based on singer',
      autoDuetNone: 'No singers found',
      autoDuetNoneDetail:
        'Auto duet reads section headers with names, like [Verse 1: Name] or [Chorus: A & B], and needs at least two singers.',
      autoDuetDone: 'Duet lines set',
      autoDuetDetail:
        'Main singer: {0}. {1} line{{s}} by {2} moved to the duet side, and {3} section header{{s}} removed. Ctrl+Z undoes it.',
      reviewTTML: 'Review TTML',
      spellCheck: 'Grammar and spelling check',
      latencyTest: 'Audio and input delay test...',
      startGuide: 'Start guide',
      github: 'GitHub',
      spicyGuides: 'Spicy Lyrics guides',
      downloadApp: 'Download desktop app',
      changelog: 'Changelog and updates',
      spotMatch: 'SpotMatch...',
    },
  },
  ribbon: {
    content: {
      groupLabel: 'Content',
      batchSyllabify: 'Syllabify',
      batchSyllabifyDesc:
        'Open the batch syllabification sidebar to split multiple lyric lines into syllables.',
      metadata: 'Metadata',
      metadataDesc: 'Open the metadata sidebar to edit file metadata.',
      findReplace: 'Find',
      findReplaceDesc: 'Open the find and replace dialog to search or replace text in lyrics.',
    },
    lineAttr: {
      groupLabel: 'Line Attributes',
      duet: 'Duet',
      background: 'Background',
      ignoreInTiming: 'Ignore in Timing',
      connectNext: 'End time to next',
      startTime: 'Start',
      endTime: 'End',
      duration: 'Dur',
    },
    timeShift: {
      groupLabel: 'Time Shift',
      delayTest: 'Delay Test',
      delay: 'Delay',
      batchTimeShift: 'Batch Shift',
      batchTimeShiftDesc:
        'Open the batch time shift dialog to adjust timestamps of multiple syllables or lines.',
    },
    romanize: {
      groupLabel: 'Romanization',
      language: 'Romanization language',
      languageDesc: 'The language the selected lyrics are in. Auto-detect works for most songs.',
      autoDetect: 'Auto-detect',
      ja: 'Japanese (Romaji)',
      zh: 'Chinese (Pinyin)',
      yue: 'Cantonese (Jyutping)',
      ko: 'Korean (Revised Romanization)',
      romanize: 'Romanize',
      romanizeDesc:
        'Fill in romanization for the selected lines or syllables. Genius is checked first, then Google and the built-in converters.',
      enabled: 'Enabled',
      enabledDesc: "Show each syllable's romanization under it.",
      aboutTitle: 'About romanization',
      aboutHow:
        'Lines are looked up on Genius first (needs your Genius token from Import Lyrics, and a song title in Metadata). If there is no page that matches line for line, Google transliteration is used, then the built-in converters.',
      aboutCanDo:
        '✓ Can do: Japanese romaji, Mandarin pinyin, Cantonese jyutping and Korean romanization, including kanji. Genius pages also cover other scripts.',
      aboutCannotDo:
        "✗ Can't do: guarantee rare kanji or names are right. The fallback is CJK only, so expect small mistakes.",
      noSelection: 'Select lines or syllables first',
      done: 'Romanization filled in',
      nothingToRomanize: 'Nothing to romanize in the selection',
      failed: 'Could not romanize',
      sourceGenius: 'Genius',
      sourceFallback: 'Fallback',
    },
    view: {
      groupLabel: 'View',
      enableSylRoman: 'Syllable Romanization',
      scrollWithPlayback: 'Scroll with Playback',
      swapTranslateRoman: 'Swap Translation',
      hideTranslateRoman: 'Hide Translation',
    },
    mark: {
      groupLabel: 'Markers',
      addBookmark: 'Bookmark',
      removeBookmark: 'Bookmark',
      bookmarkDesc:
        'Add or remove bookmark on the selected line(s) or syllable(s). Bookmarks help mark important sections and are not exported to the lyric file.',
      addComment: 'Comment',
      commentDesc:
        'Add a note to the selected line(s) or syllable(s). Comments are saved in the project and TTML file, and shown with a comment icon on the line.',
      dialogHeader: 'Comment',
      commentOnLines: 'Note for the selected line(s)',
      commentOnSyllables: 'Note for the selected syllable(s)',
      commentPlaceholder: 'Write a note…',
      commentSave: 'Save',
      commentRemove: 'Remove',
      removeAll: 'Remove All',
      removeAllDesc:
        'Remove all bookmarks and comments from the entire document. This action can be undone.',
    },
    performance: {
      groupLabel: 'Performance',
      usedHeapSize: 'Used',
      totalHeapSize: 'Allocated',
      frameRate: 'Frame Rate',
    },
    progress: {
      groupLabel: 'Progress',
      lines: 'Lines',
      words: 'Words',
      noLines: 'No lines yet',
      allSynced: 'All synced',
      left: '{0} line{{s}} left',
      mapLabel: 'Lines of the song, in order',
      cellLabel: 'Line {0}',
      cellRange: 'Lines {0}–{1}',
    },
  },
  sidebar: {
    syllabify: {
      header: 'Syllabify',
      enginePlaceholder: 'Select Engine',
      engine: 'Syllabification Engine',
      recommended: 'Recommended',
      notRecommended: 'Not recommended',
      expandDesc: 'Expand',
      collapseDesc: 'Collapse',
      customRules: 'Custom Rules',
      caseSensitive: 'Case sensitive',
      originalTextPlaceholder: 'Original text',
      addRule: 'Add Rule',
      sylDataLossWarn:
        'Existing syllable attributes will be lost. Durations will be linearly interpolated based on meaningful characters.',
      applyToSelectedLines: 'Apply to Selected Lines',
      applyToLinesAndAfter: 'Apply to Selected Lines and Following',
      applyToAll: 'Apply to All Lines',
    },
    metadata: {
      header: 'Metadata',
      templatePlaceholder: 'No template',
      templateLabel: 'Metadata field template',
      templates: {
        lrc: {
          label: 'LRC metadata template',
          ti: 'Title',
          ar: 'Artist',
          al: 'Album',
          au: 'Composer',
          lr: 'Lyricist',
          by: 'Created by',
          re: 'Created with',
          len: 'Length',
          lenValidationMsg: 'Length format should be mm:ss or mm:ss.sss',
        },
        amll: {
          label: 'AMLL TTML metadata template',
          musicName: 'Song Title',
          artists: 'Artists',
          album: 'Album',
          ncmMusicId: 'NetEase Cloud Music ID',
          qqMusicId: 'QQ Music ID',
          spotifyId: 'Spotify ID',
          appleMusicId: 'Apple Music ID',
          isrc: 'ISRC',
          ttmlAuthorGithub: 'TTML Author GitHub UID',
          ttmlAuthorGithubLogin: 'TTML Author GitHub Username',
          songwriters: 'Songwriters',
        },
      },
      addAllPresets: 'Add all presets',
      keyPlaceholder: 'Key',
      clear: 'Clear',
      addField: 'Add field',
      fetchSongwriters: 'Fetch songwriters',
      songwriters: {
        header: 'Fetch songwriters from Genius',
        pickSong: 'Pick the matching song',
        fetching: 'Fetching songwriters…',
        realNames: 'Look up real (legal) names',
        findingRealName: 'Finding real name for {0} ({1}/{2})…',
        noneFound: 'Genius has no songwriter credits for this song',
        fetched: 'Fetched songwriters from Genius',
        failed: 'Could not fetch songwriters',
      },
    },
    preference: {
      header: 'Settings',
      refreshToTakeEffect: 'Refresh the page to take effect',
      resetConfirm: {
        header: 'Reset All Settings',
        message:
          'Are you sure you want to reset all settings to defaults? This action cannot be undone.',
        action: 'Reset',
      },
      groups: {
        data: 'Data',
        key: 'Keyboard',
        content: 'Content',
        timing: 'Timing',
        spectrogram: 'Spectrogram',
        preview: 'Preview',
        compatibility: 'Compatibility',
        misc: 'Misc',
        about: 'About',
      },
      experimentalWarning: 'Experimental feature — may be unstable',
      items: {
        autoSaveEnabled: 'Auto save',
        autoSaveEnabledDesc: 'Periodically save after write permission granted',
        autoSaveIntervalMinutes: 'Auto save interval',
        autoSaveIntervalMinutesDesc: 'Time interval for auto-save trigger (min)',
        maxUndoSteps: 'Maximum undo steps',
        maxUndoStepsDesc: 'Maximum snapshots stored',
        packAudioToProject: 'Embed audio in project file',
        packAudioToProjectDesc: 'For archiving or sharing',
        ttmlAsDefault: 'Use TTML as default format',
        ttmlAsDefaultDesc: 'For new documents and saves',
        askPermissionOnOpen: 'Request write permission on open',
        askPermissionOnOpenDesc:
          'Request write permission immediately on file open to enable auto-saving',
        keyBinding: 'Key bindings',
        keyBindingDesc: 'Open keyboard shortcut settings',
        keyBindingAction: 'Configure',
        macStyleShortcuts: 'macOS-style shortcuts',
        macStyleShortcutsDesc: 'Display shortcuts using ⌘, ⌥ symbols etc.',
        audioSeekingStepMs: 'Seek step size',
        audioSeekingStepMsDesc: 'Time to jump when using hotkeys (ms)',
        swapTranslateRoman: 'Swap translation & romanization panels',
        swapTranslateRomanDesc: 'Place romanization panel on the left',
        hideTranslateRoman: 'Hide translation & romanization panels',
        hideTranslateRomanDesc: 'Hide translation & romanization panels in lyrics view',
        sylRomanEnabled: 'Enable syllable romanization',
        sylRomanEnabledDesc: 'Show per-syllable romanization',
        allowConsecutiveBackgroundLines: 'Allow consecutive and standalone background vocals',
        allowConsecutiveBackgroundLinesDesc:
          'Export consecutive background vocals together and preserve standalone background vocals for Spicy Lyrics compatibility. Other players may not support this structure.',
        discordRichPresenceEnabled: 'Discord Rich Presence',
        discordRichPresenceEnabledDesc:
          'Share project and playback details with the Discord desktop app.',
        discordRichPresenceWebHint:
          'Discord Rich Presence is only available in the desktop app. Download Folk AMLL Tool for desktop to turn it on.',
        discordRichPresenceDownload: 'Download desktop app',
        highPerformanceMode: 'High performance mode',
        highPerformanceModeDesc:
          'Lets Folk AMLL Tool use more of your PC for a smoother, faster editor: it turns on graphics card acceleration and stops the window from being slowed down in the background. Uses noticeably more CPU, GPU and RAM. Desktop app only, and it takes effect the next time you start the app.',
        globalLatencyMs: 'Global latency compensation',
        globalLatencyMsDesc: 'Positive value = audio is delayed (ms)',
        alwaysIgnoreBackground: 'Always ignore background lines',
        alwaysIgnoreBackgroundDesc: 'Always skip background lines in the timeline view',
        hideLineTiming: 'Hide line timestamps',
        hideLineTimingDesc: 'Automatically generate line timestamps from syllables',
        scrollWithPlayback: 'Auto-scroll with playback',
        scrollWithPlaybackDesc: 'Timeline view automatically scrolls following playback position',
        highlightSelectedLineOnProgress: 'Highlight selected line on progress',
        highlightSelectedLineOnProgressDesc: 'Highlight selected line on progress bar',
        compatibilityReport: 'Compatibility report',
        compatibilityReportDesc: 'Open compatibility report window',
        compatibilityReportAction: 'Open',
        notifyCompatIssuesOnStartup: 'Check compatibility on startup',
        notifyCompatIssuesOnStartupDesc: 'Show report on launch if issues are detected',
        language: 'Language',
        languageDesc: 'Select the display language',
        resetAll: 'Reset all settings',
        resetAllDesc: 'Restore all settings to default values',
        resetAllAction: 'Reset',
        aboutApp: 'About {0}',
        aboutAppDesc: 'Show software version information',
        aboutAppAction: 'About',
        githubRepo: 'GitHub repository',
        githubRepoDesc: 'Visit the source code repository',
        githubRepoAction: 'Visit',
        spectrogramHeight: 'Spectrogram height',
        spectrogramHeightDesc: 'Height of the spectrogram (pixels)',
        spectrogramColor: 'Color scheme',
        spectrogramColorDesc: 'Choose a preset or custom gradient',
        spectrogramStyle: 'Display style',
        spectrogramStyleDesc: 'Bars follow the loudness; Spectrogram shows frequencies',
        spectrogramShowSyllableBlocks: 'Show syllable blocks',
        spectrogramShowSyllableBlocksDesc:
          'Overlay adjustable syllable timing blocks on the spectrogram',
        spellCheckEnabled: 'Spell check',
        spellCheckEnabledDesc:
          "Underline possibly misspelled words using your browser's built-in spellchecker",
        spicySimpleLyrics: 'Simple Lyrics mode',
        spicySimpleLyricsDesc:
          "Spicy's calmer look: no bounce or glow on words, a plain fill sweep instead",
        spicyForceLineSynced: 'Force line-synced',
        spicyForceLineSyncedDesc: 'Fill each line as a whole instead of word by word',
        spicyJoinSplitWords: 'Join split words',
        spicyJoinSplitWordsDesc:
          'Put the syllables of a split word back together so it fills at one steady pace',
        spicyShowTranslation: 'Show translation',
        spicyShowTranslationDesc: "Show each line's translation under it in the preview",
        spicyShowRomanization: 'Show romanization',
        spicyShowRomanizationDesc:
          'Show syllable romanization in place of the original text when there is one',
        spicyBackground: 'Preview background',
        spicyBackgroundDesc: 'Animated glow, a flat accent color, or none',
        spicyShowFps: 'Show FPS counter',
        spicyShowFpsDesc: "Show the preview's frame rate in its corner",
        spicyBackgroundAnimated: 'Animated',
        spicyBackgroundColor: 'Color',
        spicyBackgroundNone: 'None',
        lintEnabled: 'Linter',
        lintEnabledDesc: 'Check the lyrics against the Spicy Lyrics guides while you edit',
        lintInlineHints: 'Hints under words',
        lintInlineHintsDesc: 'Outline words with a problem and explain it on hover',
        spotMatchProxy: 'SpotMatch proxy',
        spotMatchProxyDesc:
          'Spotify only answers its own site, so SpotMatch asks through a CORS proxy. Leave empty for corsproxy.io, or enter your own, ending where the address goes (like https://proxy.example/?url=).',
      },
    },
  },
  player: {
    chooseAudioFile: 'Choose audio file',
    playOptions: 'Playback options',
    playOptionsWheel: 'Use mouse wheel to adjust volume',
    volume: 'Volume',
    speed: 'Speed',
    zoom: 'Zoom',
    rate: 'Rate',
    resetTo: 'Reset to {0}',
    play: 'Play',
    pause: 'Pause',
    showSpectrogram: 'Show spectrogram',
    hideSpectrogram: 'Hide spectrogram',
    spectrogramUnavailable: 'Spectrogram unavailable',
    allSupportedFormats: 'All supported audio formats',
    failedToLoadAudio: {
      summary: 'Failed to Load Audio',
      detailAborted: 'File access denied by user or platform',
    },
    loadAudioSuccess: 'Audio loaded',
  },
  spectrogram: {
    emptyTip: {
      title: 'No Audio Data',
      detail: 'Load an audio file to render the spectrogram',
    },
  },
  compat: {
    dialog: {
      header: 'Compatibility Report',
      notSupported: 'NOT SUPPORTED',
      noReasonProvided: 'No reason provided',
      noImpactProvided: 'No potential issues described',
      dontCheckOnStartup: 'Do not check compatibility on startup',
      proceed: 'Continue',
    },
    sharedReasons: {
      insecureContext: 'Not running in a secure context. HTTPS or localhost access is required.',
    },
    clipboard: {
      name: 'Clipboard API',
      description:
        'The Clipboard API allows the web page to read from and write to the system clipboard with user permission.',
      impact: 'Copying and pasting content/TTML will not be available.',
      apiNotSupported:
        'Clipboard-related APIs are not supported by this browser. Supported in Chromium 66+, Firefox 125+, Safari 13.1+.',
    },
    fileSystem: {
      name: 'File System API',
      description:
        'The File System API enables the web page to read and write files on disk with user permission, providing near-native file handling.',
      impact:
        'Files cannot be written directly — saves will use browser download instead. Auto-save functionality will be unavailable.',
      apiNotSupported:
        'File System-related APIs are not supported. Available in Chromium 86+. Firefox and Safari do not support it yet.',
    },
    mediaSession: {
      name: 'Media Session API',
      description:
        'The Media Session API allows the web page to customize media notifications and respond to media hardware key events.',
      impact:
        'Media playback cannot be controlled from system media controls (e.g. lock screen or notification center).',
      apiNotSupported:
        'Media Session-related APIs are not supported. Available in Chromium 72+, Firefox 82+, Safari 15+. Firefox on Android currently does not support it.',
    },
    sharedArrayBuffer: {
      name: 'SharedArrayBuffer',
      description: 'SharedArrayBuffer enables efficient data sharing between multiple threads.',
      impact: 'Spectrogram visualization will not be available.',
      apiNotSupported:
        'SharedArrayBuffer is not supported. Available in Chromium 68+, Firefox 79+, Safari 15.2+.',
      coiRequired:
        'Cross-Origin Isolation (COOP/COEP) is not enabled. Contact the deployment provider to add the required HTTP headers, or adjust build options to enable Service Worker-based cross-origin isolation.',
      coiWorkaround:
        'Cross-Origin Isolation (COOP/COEP) is not enabled. This deployment attempts to enable it via Service Worker. If it doesn’t work, please try refreshing the page.',
    },
  },
  formats: {
    sharedReferences: {
      wikipedia: 'Wikipedia',
      officialDoc: 'Official Docs',
    },
    alp: {
      name: 'AMLL Editor Project',
      description:
        'AMLL Editor project file format. Embeds audio and lyric data, ideal for saving and sharing projects.',
    },
    ttml: {
      name: 'AMLL TTML',
      description:
        'Lyric format based on W3C TTML standard, following the AMLL TTML specification.',
    },
    lrc: {
      name: 'Standard LRC',
      description:
        'The most common lyric format. Supports line-level timestamps only, no per-syllable timing. For LRC-based extended formats, select the corresponding option.',
    },
    lrcA2: {
      name: 'LRC A2',
      description:
        'LRC-based extended format with line and per-syllable timestamps. Originally proposed by A2 Media Player.',
    },
    yrc: {
      name: 'NCM Lyrics',
      description:
        'NetEase Cloud Music proprietary per-syllable lyric format. Supports line and syllable timestamps.',
    },
    qrc: {
      name: 'QQ Music Lyrics',
      description:
        'QQ Music proprietary per-syllable lyric format. Supports line and syllable timestamps.',
    },
    lyl: {
      name: 'Lyricify Lines',
      description:
        'Lyricify proprietary line timestamp format, does not support syllable-level timestamps.',
    },
    lys: {
      name: 'Lyricify Syllable',
      description:
        'Lyricify proprietary syllable timestamp format, supports syllable-level, background and duet lyrics.',
    },
    lqe: {
      name: 'Lyricify Quick Export',
      description:
        'Lyricify proprietary quick export format, based on Lyricify Syllable with added support for translations and romanizations.',
    },
    spl: {
      name: 'SaltPlayer Lyrics',
      description:
        'Salt Player proprietary format based on LRC extensions. Supports line/syllable timestamps and translations. Complex rules may limit full compatibility.',
    },
  },
  file: {
    allSupportedFormats: 'All Supported Formats',
    untitled: 'Untitled',
    loaded: 'File Loaded',
    failedToReadErr: {
      summary: 'Failed to read file',
      typeNotSupported: 'Unsupported file type: {0}',
    },
    dataDropConfirm: {
      header: 'Unsaved changes',
      message: 'Continuing will discard all unsaved changes. This action cannot be undone.',
      acceptLabel: 'Continue Anyway',
    },
    loadFileSuccess: 'File loaded',
    failedToLoadErr: {
      summary: 'Failed to load file',
      detailAborted: 'File access denied by user or platform',
    },
    clipboardIsEmptyErr: 'Clipboard is empty',
    failedToPasteTTML: 'Failed to import TTML from clipboard',
    failedToCopyTTML: 'Failed to copy TTML to clipboard',
    pasteTTMLSuccess: 'TTML imported from clipboard',
    copyTTMLSuccess: 'TTML copied to clipboard',
    newBlankProjectSuccess: 'Blank project created',
    failedBlankProject: {
      summary: 'Failed to create blank project',
      detailAborted: 'Operation aborted by user',
    },
    saveFileSuccess: 'File saved',
    failedToSaveErr: {
      summary: 'Failed to save file',
      detailAborted: 'File write denied by user or platform',
    },
    saveAsSuccess: 'File saved as...',
    failedToSaveAsErr: {
      summary: 'Failed to save file as...',
      detailAborted: 'File write denied by user or platform',
    },
  },
  find: {
    header: 'Find & Replace',
    mode: {
      find: 'Find',
      replace: 'Replace',
    },
    placeholder: {
      find: 'Find what',
      replace: 'Replace with',
    },
    moreOptionSwitch: 'More Options',
    optionsHeader: 'Options',
    options: {
      caseSensitive: 'Case Sensitive',
      wholeWord: 'Whole Word',
      wholeField: 'Whole Field',
      crossSyl: 'Cross-Syllable Match',
      useRegex: 'Use Regular Expression',
      loopSearch: 'Wrap Around',
    },
    scopeHeader: 'Scope',
    scope: {
      sylContent: 'Syllable',
      sylRoman: 'Syllable Romanization',
      trans: 'Translation',
      roman: 'Romanization',
      lineRoman: 'Line Romanization',
      lineTrans: 'Translation',
    },
    actions: {
      replace: 'Replace',
      replaceAll: 'Replace All',
      findPrev: 'Find Previous',
      findNext: 'Find Next',
    },
    infLoopErr: {
      summary: 'Search Failed',
      detail: 'Infinite loop detected. Please report this issue.',
    },
    noResultWarn: {
      summary: 'No Results Found',
      detailEmpty: 'The selected scope is empty.',
      detailNoMatch: 'Reached the end of document without finding any matches.',
      detailNoMatchEnd:
        'Reached the end of document — no more matches.\nEnable “Wrap Around” to continue searching from the beginning.',
    },
    replaceSuccess: {
      summary: 'Replacement Complete',
      detail: 'Replaced {0} occurrence{{s}}.',
    },
  },
  hotkey: {
    dialogHeader: 'Key Bindings',
    notBinded: 'Not Bound',
    btns: {
      add: 'Add',
      del: 'Remove',
      reset: 'Reset to Defaults',
    },
    groupTitles: {
      file: 'File Operations',
      view: 'View & Interface',
      editing: 'Editing',
      timing: 'Timing',
      audio: 'Audio Control',
    },
    commands: {
      open: 'Open',
      save: 'Save',
      saveAs: 'Save As',

      new: 'New Blank Project',
      exportToClipboard: 'Export to Clipboard',
      importFromClipboard: 'Import from Clipboard',

      switchToContent: 'Switch to Edit View',
      switchToTiming: 'Switch to Time View',
      switchToPreview: 'Switch to Preview',

      preferences: 'Settings',
      batchSplitText: 'Batch Syllabify',
      metadata: 'Metadata',

      batchTimeShift: 'Batch Time Shift',
      undo: 'Undo',
      redo: 'Redo',
      bookmark: 'Toggle Bookmark',
      find: 'Find',
      replace: 'Replace',
      delete: 'Delete',
      selectAllLines: 'Select All Lines',
      selectAllSyls: 'Select All Syllables',
      breakLine: 'Split Line',
      duet: 'Toggle Duet Line',
      background: 'Toggle Background Line',
      connectNextLine: 'Toggle Sibling Line Connection',
      combineLines: 'Combine Lines',

      goPrevLine: 'Previous Line',
      goPrevSyl: 'Previous Syllable',
      goPrevSylnPlay: 'Previous Syllable & Play',
      goNextLine: 'Next Line',
      goNextSyl: 'Next Syllable',
      goNextSylnPlay: 'Next Syllable & Play',
      playCurrSyl: 'Play Current Syllable',
      markBegin: 'Set Start Time',
      markEndBegin: 'Set End & Next Start (Continue)',
      markEnd: 'Set End Time',

      chooseMedia: 'Select Media',
      seekBackward: 'Seek Backward',
      volumeUp: 'Volume Up',
      playPauseAudio: 'Play / Pause',
      seekForward: 'Seek Forward',
      volumeDown: 'Volume Down',
    },
    keyNames: {
      space: 'Space',
    },
  },
  syllabify: {
    engines: {
      basic: {
        name: 'Basic',
        description:
          'Splits Western words by whitespace; splits CJK text character-by-character. Custom rules are applied to the resulting tokens (pre-split words are not merged).',
      },
      jaBasic: {
        name: 'Japanese Basic',
        description:
          'Special handling for Japanese small kana (ゃゅょ etc.). Custom rules take priority; remaining parts are split according to built-in rules.',
      },
      prosodic: {
        name: 'Prosodic (English)',
        description:
          'Uses SUBTLEXus corpus. Syllables are derived from Prosodic to build a dictionary. High-frequency words are manually verified. Falls back to Compromise for unmatched words.',
      },
      silabas: {
        name: 'Silabas (Spanish)',
        description:
          'Orthographic Spanish syllabification provided by the Silabas.js library, based on modern corpus. Ported from the ULPGC Silabeador TIP C++ implementation.',
      },
      silabeador: {
        name: 'Silabeador (Spanish)',
        description:
          'Orthographic Spanish syllabification provided by the Silabeador library, mainly based on Golden Age corpus. Runs via Pyodide, may be slow on first load.',
      },
      compromise: {
        name: 'Compromise (English)',
        description:
          'Pure orthographic English syllable splitting provided by the Compromise library.',
      },
      syllabifyFr: {
        name: 'Syllabify-fr (French)',
        description: 'Orthographic French syllable splitting provided by the Syllabify-fr library.',
      },
      syllabify: {
        name: 'Syllabify (Russian)',
        description: 'Orthographic Russian syllable splitting provided by the Syllabify library.',
      },
      none: {
        name: 'None',
        description:
          'Does not perform syllable splitting. All text in a line is merged into a single syllable. Custom rules have no effect. Suitable for creating line-by-line lyrics.',
      },
    },
  },
  components: {
    confirmDialog: {
      cancel: 'Cancel',
      continue: 'Continue',
    },
    emptyTipDefault: 'No content to display in the current view',
  },
  importLyrics: {
    header: 'Import Lyrics',
    sourcesLabel: 'Lyrics source',
    sources: {
      plainText: 'Paste',
      genius: 'Genius',
      lrclib: 'LRCLIB',
    },
    textLabel: 'Lyrics text',
    textPlaceholder:
      'Paste lyrics here, one line per row. Header rows like [Chorus] go on their own row and are removed on import.',
    lineCount: '{0} lines',
    import: 'Import lyrics',
    imported: 'Imported {0} lines',
    importFailed: 'Import failed',
    empty: 'There are no lyrics to import',
    songwriters: 'Fetch songwriters from Genius',
    songwritersFailed: 'Could not fetch songwriters',
    cleanUp: {
      title: 'Clean up',
      restore: 'Restore original text',
      process: 'Process lyrics',
      processHint:
        'Splits words, tidies punctuation and spacing, and moves parenthesized vocals to background lines.',
      processed: 'Lyrics prepared for syllable syncing.',
      split: 'Split syllables',
      splitHint:
        'Marks syllables with the word separator, using the syllable engine below. Fix any marks in the text before importing.',
      splitEngine: 'Syllable engine',
      splitDone: 'Syllables marked. Check them before importing.',
      splitNothing: 'Nothing to split.',
      splitFailed: 'Could not split syllables',
    },
    steps: {
      advanced: 'Advanced',
      removeInlineBrackets: 'Remove inline notes',
      removeInlineBracketsHint: 'Drops [notes] in the middle of a line. Header rows are kept.',
      backgroundVocals: 'Parentheses to background',
      backgroundVocalsHint: 'Moves (vocals) to their own background line.',
      capitalizeBackground: 'Capitalize background lines',
      capitalizeBackgroundHint: 'Starts each background line with a capital letter.',
      emDashes: 'Em dashes',
      emDashesHint: 'Turns double hyphens and stray hyphens into em dashes.',
      splitHyphens: 'Split hyphenated words',
      splitHyphensHint: 'Splits words like mm-hmm after the hyphen.',
      splitCjk: 'Split CJK characters',
      splitCjkHint:
        'Splits Chinese, Japanese and Korean text into characters and at script changes.',
      punctuationSpacing: 'Tidy punctuation',
      punctuationSpacingHint:
        'One space after commas, none before punctuation, and quotes kept on their word.',
      collapseSpaces: 'Collapse spaces',
      collapseSpacesHint: 'Turns runs of spaces into one.',
      splitWords: 'Split at spaces',
      splitWordsHint: 'Marks each space as a word boundary for the import.',
    },
    normalize: {
      title: 'Normalize',
      apostrophes: 'Straighten apostrophes',
      apostrophesHint: 'Turns ’ ‘ ´ and similar marks into the plain apostrophe.',
      cyrillicEs: 'Fix Cyrillic Е/е in Latin words',
      cyrillicEsHint: 'Replaces lookalike Cyrillic letters hidden inside English words.',
    },
    format: {
      title: 'Text format',
      mode: 'Text content',
      modes: {
        lyric: 'Lyrics only',
        lyricTrans: 'Lyrics with translation',
        lyricRoman: 'Lyrics with romanization',
        lyricTransRoman: 'Lyrics with translation and romanization',
      },
      layout: 'Translation and romanization layout',
      layouts: {
        interleavedLine: 'On separate lines',
        sameLineSeparator: 'On the same line',
      },
      lineSeparator: 'Line separator',
      swap: 'Swap translation and romanization lines',
      wordSeparator: 'Word separator',
      usePrefixes: 'Use line prefixes',
      bgPrefix: 'Background line prefix',
      duetPrefix: 'Duet line prefix',
    },
    markup: {
      toolbar: 'Line tools',
      background: 'Background line',
      duet: 'Duet line',
      split: 'Split or join syllable',
      hint: 'Alt+click between letters to split, click a dot to join.',
      joinSyllables: 'Join syllables',
      gutter: {
        background: 'Background',
        duet: 'Duet',
        translation: 'Translation',
        romanization: 'Romanization',
        removed: 'Removed',
        dropped: 'Not imported',
        missingTranslation: 'Missing translation',
        missingRomanization: 'Missing romanization',
      },
    },
    online: {
      tokenTitle: 'Connect to Genius',
      tokenDesc:
        'Genius needs your own Client Access Token to search. It is stored only in this browser, so you will not be asked again.',
      tokenGuide: 'How to get a token',
      tokenCreate: 'Open Genius API Clients',
      tokenPlaceholder: 'Paste your Client Access Token',
      tokenSave: 'Save and continue',
      tokenChange: 'Change access token',
      tokenRejected: 'Genius rejected this access token. Please check it and enter it again.',
      searchPlaceholder: 'Search for a song or artist',
      search: 'Search',
      searching: 'Searching…',
      noResults: 'No results found',
      startTip: 'Enter a keyword to start searching',
      matchesAudio: 'Matches your audio length',
      syncedAvailable: 'Has a synced version',
      unknownArtist: 'Unknown artist',
      noLyrics: 'No lyrics are available for this song',
      searchFailed: 'Search failed',
      lyricsFailed: 'Could not load the lyrics',
      showResults: 'Show search results',
      backToText: 'Back to text',
      usingTrack: 'Details from {0} by {1}',
      dropTrack: "Don't use these details",
    },
  },
  importFromText: {
    header: 'Import from Plain Text',
    modes: {
      separate: 'Separate Inputs',
      separateDesc:
        'Input original lyrics, translation, and romanization in separate text areas. Lines at the same position form a group.',
      interleaved: 'Interleaved Lines',
      interleavedDesc:
        'Original lyrics mixed with translation and romanization lines in alternating order. Consecutive lines form a group.',
    },
    fields: {
      original: 'Original Lyrics',
      keepCurrentLinesTip: '(Keep existing lines)',
      trans: 'Translation',
      roman: 'Romanization',
      atLeastProvideOne: 'Provide at least one field',
    },
    toolBtns: {
      removeTimestamps: 'Remove Timestamps',
      removeEmptyLines: 'Remove Empty Lines',
      normalizeSpaces: 'Normalize Spaces',
      capitalizeFirstLetter: 'Capitalize First Letter',
      removeTrailingPunc: 'Remove Trailing Punctuation',
    },
    lineOrder: {
      header: 'Line Order Configuration',
      cycleLengthHint: 'Current cycle contains {0} lines',
      original: 'Original Line',
      trans: 'Translation Line',
      roman: 'Romanization Line',
      emptyLineCount: 'Empty Lines Between Groups',
    },
    cancel: 'Cancel',
    action: 'Import',
  },
  importFromOtherFormats: {
    header: 'Import from Other Lyric Formats',
    noDescriptionProvided: 'No description provided',
    showExamples: 'Show Examples',
    fromFile: 'Open from File',
    exampleLabel: 'Format Example',
    cancel: 'Cancel',
    import: 'Import',
    requireSelectFormat: 'Please select a format on the left',
  },
  about: {
    header: 'About',
    version: 'Version',
    description:
      'Open-source per-syllable lyric editor built with Vue. Works with the AMLL ecosystem and is forked from %upstream%, maintained and developed by %author%.',
    githubBtn: 'GitHub Repository',
    detailBtn: 'Show Details',
    detail: {
      version: 'Version',
      channel: 'Build Channel',
      hash: 'Commit Hash',
      buildTime: 'Build Time',
      amllCoreVersion: 'AMLL Core Version',
      amllVueVersion: 'AMLL Vue Version',
      notSpecified: 'Not specified',
    },
  },
  batchTimeShift: {
    header: 'Batch Time Shift',
    signHint: 'Positive = delay, Negative = advance',
    applyToSyl: 'Apply to Selected Syllables',
    applyToLine: 'Apply to Selected Lines',
    applyToAll: 'Apply to All',
  },
  consoleArt,
  lint: {
    rules: {
      wordUntimed: {
        name: 'Untimed word',
        message: 'This word has no timing',
      },
      linesUnsynced: {
        name: 'Unsynced lines',
        message: '{0} line{{s}} not synced yet',
      },
      wordEndsBeforeStart: {
        name: 'Word ends before it starts',
        message: 'This word ends before it starts',
        fix: 'Swap start and end',
      },
      wordOutsideLine: {
        name: 'Word outside its line',
        message: 'Words start before or end after their line',
        fix: 'Fit line to its words',
      },
      wordsOverlap: {
        name: 'Overlapping words',
        message: 'Adjacent words overlap in time',
        fix: 'End it where the next word starts',
      },
      tinyGap: {
        name: 'Words almost touch',
        message: 'Words almost touch ({0} ms gap)',
        fix: 'Join them',
      },
      linesOutOfOrder: {
        name: 'Lines out of order',
        message: 'This line starts before the line above it',
      },
      mixedTimingMode: {
        name: 'Mixed timing modes',
        message:
          'Line-synced and word-synced lines are mixed. Spicy Lyrics needs one mode for the whole song',
      },
      emptyLine: {
        name: 'Empty line',
        message: 'Empty line',
        fix: 'Delete line',
      },
      sectionHeader: {
        name: 'Section header',
        message: "Section headers like [Chorus] aren't sung: remove them",
      },
      stageDirection: {
        name: 'Bracketed note',
        message: '"{0}" isn\'t sung. Remove bracketed notes and placeholders',
        fix: 'Remove it',
      },
      repeatMarker: {
        name: 'Repeat marker',
        message: 'Write repeats out in full instead of x2 or "repeat"',
      },
      bgNotAfterMain: {
        name: 'Background line without a main line',
        message:
          'No main line right above this background line: it will be exported as a main line',
        fix: 'Make it a main line',
      },
      bgParentheses: {
        name: 'Parentheses in background vocals',
        message: "Background vocals don't need parentheses",
        fix: 'Remove parentheses',
      },
      capitalizeLineStart: {
        name: 'Line starts lowercase',
        message: 'Line should start with a capital letter',
        fix: 'Capitalize',
      },
      capitalizeInParens: {
        name: 'Lowercase in parentheses',
        message: 'Capitalize the first word in parentheses',
      },
      ellipsis: {
        name: 'Ellipsis',
        message: "Don't use ... or … for pauses or gaps",
        fix: 'Remove it',
      },
      trailingPunctuation: {
        name: 'Comma or period at line end',
        message: 'Line should not end with a comma or period',
        fix: 'Remove it',
      },
      stackedMarks: {
        name: 'Stacked ! or ?',
        message: "Don't stack marks like !! or ?!",
        fix: 'Use one mark',
      },
      curlyQuotes: {
        name: 'Curly quotes',
        message: 'Use straight quotes and apostrophes',
        fix: 'Straighten',
      },
      hyphenNotEmDash: {
        name: 'Hyphen for a cut-off',
        message: 'Use an em dash (—) for a cut-off word',
        fix: 'Use —',
      },
      markAfterEmDash: {
        name: 'Punctuation after em dash',
        message: "Don't put punctuation right after an em dash",
        fix: 'Remove it',
      },
      censorFormat: {
        name: 'Censored word format',
        message: 'Write a beeped word as exactly four asterisks: ****',
        fix: 'Use ****',
      },
      allCaps: {
        name: 'Line in all caps',
        message: "Don't write a whole line in capitals",
        fix: 'Use normal capitals',
      },
      elongatedWord: {
        name: 'Stretched spelling',
        message: "Don't add letters for a held note: timing shows the length",
      },
      spelledNumber: {
        name: 'Number in digits',
        message: 'Consider spelling out the number',
      },
      preferredSpelling: {
        name: 'Preferred spelling',
        message: 'Use "{use}" instead of "{found}"',
        fix: 'Change to "{0}"',
      },
      ampersand: {
        name: 'Ampersand',
        message: 'Write & as "and"',
        fix: 'Use "and"',
      },
      trademarkSymbol: {
        name: 'Trademark symbol',
        message: "Don't add ™, ® or © symbols",
        fix: 'Remove it',
      },
      extraSpace: {
        name: 'Extra space',
        message: 'More than one space between words',
        fix: 'Remove extra space',
      },
      noSongwriters: {
        name: 'No songwriters',
        message: 'No songwriters in the metadata',
        fix: 'Open metadata',
      },
      songwritersCombined: {
        name: 'Several songwriters in one tag',
        message: '"{0}" looks like several names in one tag',
        fix: 'Split into separate names',
      },
    },
    ui: {
      title: 'Linter issues',
      all: 'All',
      fix: 'Fix',
      ignore: 'Ignore for this session',
      jump: 'Go to line',
      line: 'Line {0}',
      file: 'File',
      noIssues: 'No problems found',
      disabled: 'The linter is off. Turn it on in Settings.',
      showIgnored: 'Show {0} ignored',
      refresh: 'Check again',
      close: 'Close',
      severity: {
        error: 'Error',
        warning: 'Warning',
        info: 'Info',
      },
      category: {
        timing: 'Timing',
        text: 'Text',
        structure: 'Structure',
        metadata: 'Metadata',
      },
      rulesHeader: 'Rules',
      resetRules: 'Reset all rules',
      off: 'Off',
    },
  },
  timeStretch: {
    header: 'Time Stretch',
    hint: 'Speed every time up or down by a percentage. Use it when lyrics drift further out of sync as the song goes on, for example after the audio was swapped for another version.',
    factor: 'Stretch by',
    orLengths: 'Or work it out from two song lengths (old → new):',
    from: '3:25.120',
    to: '3:27.000',
    useLengths: 'Use',
    anchor: 'Keep in place',
    anchorStart: 'Song start',
    anchorFirst: 'First timed word',
    applyToLines: 'Apply to {0} selected line{{s}}',
    applyToAll: 'Apply to all lines',
  },
  history: {
    header: 'Restore from history',
    hint: 'Folk keeps a copy of your lyrics in this browser every few minutes while you edit, and when you close the tab. The last 30 are kept.',
    empty: 'No copies yet. They appear here once you start editing.',
    counts: '{0} line{{s}}, {1} word{{s}}',
    restore: 'Restore',
    delete: 'Delete this copy',
    saveNow: 'Keep a copy now',
  },
  latencyTest: {
    header: 'Delay test',
    hint: 'Press Start, then tap the pad (or press Space) on every click. The first four clicks are practice. Folk measures how late your taps land and can set the Delay setting to match, so words you mark line up with the music.',
    ready: 'Press Start to begin',
    tapHere: 'Tap on every click',
    start: 'Start',
    stop: 'Stop',
    again: 'Test again',
    apply: 'Use this delay',
    taps: '{0} tap{{s}}',
    spread: '± {0} ms',
    current: 'Current delay: {0} ms',
  },
  startGuide: {
    header: 'Start Guide',
    stepOf: 'Step {0} of {1}',
    back: 'Back',
    next: 'Next',
    done: 'Done',
    steps: {
      load: {
        title: 'Load the song and its lyrics',
        text: 'Drop an audio file on the player at the bottom. Then paste or search the lyrics, or open a TTML, LRC or other lyrics file from the Open button.',
        action: 'Import lyrics',
      },
      split: {
        title: 'Split lines into words',
        text: 'Each line needs its words (or syllables) as separate pieces before you can time them. Syllabify does it for the whole song at once.',
        action: 'Open Syllabify',
      },
      sync: {
        title: 'Time the words',
        text: 'Switch to Time and play the song. Press a key as each word starts and ends; Folk moves on to the next word by itself.',
        play: 'play / pause',
        begin: 'word starts',
        next: 'next word starts',
        end: 'word ends',
        action: 'Go to Time',
      },
      check: {
        title: 'Check it',
        text: 'The counts in the top bar show problems the linter found, following the Spicy Lyrics guides. Words with a problem are outlined; hover one to see why and fix it in one click.',
        action: 'Show problems',
      },
      preview: {
        title: 'Watch the preview',
        text: 'Preview plays the lyrics the way listeners will see them, so you can catch timing that looks off.',
        action: 'Open Preview',
      },
      save: {
        title: 'Save and share',
        text: 'Save as TTML from the Open menu, or copy the TTML to the clipboard. Folk also keeps copies as you go: Open → Restore from history brings back an earlier one.',
      },
    },
  },
  emptyLyrics: {
    title: 'No lyric lines',
    text: 'Add lines from the right-click menu, or open or import existing lyrics.',
    textTiming: 'There is nothing to time yet. Import lyrics, or add them in Edit first.',
    startGuide: 'Start guide',
    importLyrics: 'Import lyrics',
    openTTML: 'Open TTML',
  },
  spotMatch: {
    header: 'SpotMatch',
    hint: 'Finds other Spotify IDs for the same recording, such as the single, the album and compilation versions, so the lyrics show on all of them. Only track details are looked up, never audio. Based on SpotMatch by TheX24.',
    placeholder: 'Spotify link or track ID',
    find: 'Find matches',
    searching: 'Searching...',
    depth: 'Search depth',
    presets: {
      quick: 'Quick',
      balanced: 'Balanced',
      deep: 'Deep',
      exhaustive: 'Exhaustive',
    },
    source: 'Your track',
    found: '{0} match{{es}} found',
    selectAll: 'Select all',
    selectNone: 'Select none',
    openInSpotify: 'Open in Spotify',
    copyIds: 'Copy IDs',
    copied: 'IDs copied, ready for the Spicy Lyrics bot',
    addToMetadata: 'Add {0} to metadata',
    added: '{0} Spotify ID{{s}} added to the metadata',
  },
} as const satisfies Translations

export default en
