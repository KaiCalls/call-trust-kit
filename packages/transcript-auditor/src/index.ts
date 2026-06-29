/**
 * @kaicalls/transcript-auditor
 *
 * A pluggable compliance linter for call transcripts + outbound configs. Ships
 * a `ComplianceRule` interface, a `runLinter` (transcript) and `lintConfig`
 * (config) runner, and a starter rule set: ai-disclosure-present,
 * recording-disclosure-present, opt-out-honored.
 *
 * NOT LEGAL ADVICE. Findings are advisory engineering signals.
 */

export * from './transcript.js';
export * from './linter.js';
export * from './rules/index.js';
