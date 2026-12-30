import { metadataRules } from './rules/metadata'
import { structureRules } from './rules/structure'
import { textRules } from './rules/text'
import { timingRules } from './rules/timing'
import type { LintContext, LintIssue, LintRule, LintSeverity } from './types'

export type * from './types'

export const lintRules: LintRule[] = [
  ...timingRules,
  ...structureRules,
  ...textRules,
  ...metadataRules,
]

export interface RuleSetting {
  enabled?: boolean
  severity?: LintSeverity
}

export const severityOrder: Record<LintSeverity, number> = { error: 0, warning: 1, info: 2 }

/** Runs every enabled rule. Issues come back in line order, file-wide ones first. */
export function runLint(
  ctx: LintContext,
  settings: Record<string, RuleSetting> = {},
  ignored: ReadonlySet<string> = new Set(),
): LintIssue[] {
  const issues: LintIssue[] = []
  for (const rule of lintRules) {
    const setting = settings[rule.id]
    if (setting?.enabled === false) continue
    const severity = setting?.severity ?? rule.defaultSeverity
    let raw
    try {
      raw = rule.check(ctx)
    } catch (e) {
      // One broken rule must not take the others down
      console.error(`Lint rule ${rule.id} failed`, e)
      continue
    }
    for (const { detail, ...r } of raw) {
      const key = [rule.id, r.line?.id ?? 'file', detail ?? ''].join('|')
      if (ignored.has(key)) continue
      issues.push({ ...r, rule: rule.id, severity, key })
    }
  }
  return issues.sort(
    (a, b) =>
      (a.lineNumber ?? 0) - (b.lineNumber ?? 0) ||
      severityOrder[a.severity] - severityOrder[b.severity],
  )
}
