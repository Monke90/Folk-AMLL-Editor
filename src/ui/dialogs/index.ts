import type { Component } from 'vue'

import type { ValueOf } from '@utils/types'

import AboutDialog from './dialogComponents/AboutDialog.vue'
import BatchTimeShiftDialog from './dialogComponents/BatchTimeShiftDialog.vue'
import ChecklistDialog from './dialogComponents/ChecklistDialog.vue'
import CommentDialog from './dialogComponents/CommentDialog.vue'
import CompatibilityDialog from './dialogComponents/CompatibilityDialog.vue'
import FetchSongwritersDialog from './dialogComponents/FetchSongwritersDialog.vue'
import FindReplaceDialog from './dialogComponents/FindReplaceDialog.vue'
import FromOtherFormatModal from './dialogComponents/FromOtherFormatModal.vue'
import FromTextModal from './dialogComponents/FromTextModal.vue'
import GetSongDialog from './dialogComponents/GetSongDialog.vue'
import HistoryDialog from './dialogComponents/HistoryDialog.vue'
import KeyBindingDialog from './dialogComponents/KeyBindingDialog.vue'
import LatencyTestDialog from './dialogComponents/LatencyTestDialog.vue'
import LintDialog from './dialogComponents/LintDialog.vue'
import SplitWordDialog from './dialogComponents/SplitWordDialog.vue'
import SpotMatchDialog from './dialogComponents/SpotMatchDialog.vue'
import StartGuideDialog from './dialogComponents/StartGuideDialog.vue'
import TimeStretchDialog from './dialogComponents/TimeStretchDialog.vue'
import TranslateDialog from './dialogComponents/TranslateDialog.vue'

export const DialogKey = {
  BatchTimeShift: 'batchTimeShift',
  FindReplace: 'findReplace',
  KeyBinding: 'keyBinding',
  About: 'about',
  FromOtherFormat: 'fromOtherFormat',
  FromText: 'fromText',
  FetchSongwriters: 'fetchSongwriters',
  Compatibility: 'compatibility',
  Comment: 'comment',
  Lint: 'lint',
  TimeStretch: 'timeStretch',
  History: 'history',
  LatencyTest: 'latencyTest',
  StartGuide: 'startGuide',
  SpotMatch: 'spotMatch',
  Translate: 'translate',
  Checklist: 'checklist',
  GetSong: 'getSong',
  SplitWord: 'splitWord',
} as const
export type DialogKey = ValueOf<typeof DialogKey>

interface DialogReg {
  key: DialogKey
  component: Component
}

export const dialogRegs: DialogReg[] = [
  { key: DialogKey.BatchTimeShift, component: BatchTimeShiftDialog },
  { key: DialogKey.FindReplace, component: FindReplaceDialog },
  { key: DialogKey.KeyBinding, component: KeyBindingDialog },
  { key: DialogKey.About, component: AboutDialog },
  { key: DialogKey.FromOtherFormat, component: FromOtherFormatModal },
  { key: DialogKey.FromText, component: FromTextModal },
  { key: DialogKey.FetchSongwriters, component: FetchSongwritersDialog },
  { key: DialogKey.Compatibility, component: CompatibilityDialog },
  { key: DialogKey.Comment, component: CommentDialog },
  { key: DialogKey.Lint, component: LintDialog },
  { key: DialogKey.TimeStretch, component: TimeStretchDialog },
  { key: DialogKey.History, component: HistoryDialog },
  { key: DialogKey.LatencyTest, component: LatencyTestDialog },
  { key: DialogKey.StartGuide, component: StartGuideDialog },
  { key: DialogKey.SpotMatch, component: SpotMatchDialog },
  { key: DialogKey.Translate, component: TranslateDialog },
  { key: DialogKey.Checklist, component: ChecklistDialog },
  { key: DialogKey.GetSong, component: GetSongDialog },
  { key: DialogKey.SplitWord, component: SplitWordDialog },
]
