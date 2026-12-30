import type { LyricLine, LyricSyllable, MetadataMap } from '@core/types'

export type LintSeverity = 'error' | 'warning' | 'info'

export type LintCategory = 'timing' | 'text' | 'structure' | 'metadata'

export interface LintFix {
  /** Short button text, such as "Remove extra space" */
  label: string
  /** Changes the lyrics in place. The edit history records it like any other edit. */
  apply: () => void
}

export interface LintIssue {
  /** Unique for this problem in this place; used to ignore it and as a list key */
  key: string
  rule: string
  severity: LintSeverity
  message: string
  /** The line it is on, if any */
  line?: LyricLine
  /** 1-based position of the line, as the editor shows it */
  lineNumber?: number
  /** The words to mark under the lyrics. Empty for a problem with a whole line or the file. */
  syllables: LyricSyllable[]
  fix?: LintFix
}

export interface LintContext {
  lines: readonly LyricLine[]
  metadata: MetadataMap
  allowConsecutiveBackgroundLines: boolean
  /** Removes a line from the lyrics */
  deleteLine: (line: LyricLine) => void
  /** Opens the metadata panel, for problems only fixed there */
  openMetadata?: () => void
}

/** What a rule reports; the engine fills in the rule id, severity and key */
export type RawIssue = Omit<LintIssue, 'rule' | 'severity' | 'key'> & {
  /** Tells apart two problems of the same rule on the same line */
  detail?: string
}

export interface LintRule {
  id: string
  category: LintCategory
  defaultSeverity: LintSeverity
  check: (ctx: LintContext) => RawIssue[]
}
