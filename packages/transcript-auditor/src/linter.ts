/**
 * Compliance linter core: the ComplianceRule interface + runners.
 *
 * `runLinter` evaluates transcript rules; `lintConfig` validates an outbound
 * config against the calling-hour + disclosure rules. Pure and dependency-light.
 * Not legal advice.
 */

import {
  getCallingHours,
  getCountryRule,
  type DisclosureMode,
} from '@kaicalls/compliance-rules';

import type { OutboundConfig, Transcript } from './transcript.js';

export type Severity = 'error' | 'warning' | 'info';

export interface RuleFinding {
  ruleId: string;
  severity: Severity;
  message: string;
  /** Index of the offending turn, when applicable. */
  turnIndex?: number;
}

export interface AuditContext {
  transcript: Transcript;
}

export interface ComplianceRule {
  id: string;
  description: string;
  severity: Severity;
  /** Pure: inspects the context and returns zero or more findings. */
  evaluate(ctx: AuditContext): RuleFinding[];
}

export interface AuditReport {
  findings: RuleFinding[];
  errorCount: number;
  warningCount: number;
  infoCount: number;
  /** True when there are no error-severity findings. */
  passed: boolean;
}

function summarize(findings: RuleFinding[]): AuditReport {
  const errorCount = findings.filter((f) => f.severity === 'error').length;
  const warningCount = findings.filter((f) => f.severity === 'warning').length;
  const infoCount = findings.filter((f) => f.severity === 'info').length;
  return { findings, errorCount, warningCount, infoCount, passed: errorCount === 0 };
}

export function runLinter(
  transcript: Transcript,
  rules: ComplianceRule[],
): AuditReport {
  const ctx: AuditContext = { transcript };
  const findings: RuleFinding[] = [];
  for (const rule of rules) {
    try {
      findings.push(...rule.evaluate(ctx));
    } catch (err) {
      findings.push({
        ruleId: rule.id,
        severity: 'warning',
        message: `rule threw: ${(err as Error).message}`,
      });
    }
  }
  return summarize(findings);
}

/**
 * Validate an outbound config (calling window, disclosure modes, channels,
 * target states) against the compliance rules. This is the `call-trust lint`
 * config path.
 */
export function lintConfig(config: OutboundConfig): AuditReport {
  const findings: RuleFinding[] = [];
  const country = (config.country || 'US').toUpperCase();
  const rule = getCountryRule(country);

  // 1. Calling window must sit inside the country's weekday window.
  if (config.callingWindow) {
    const { start, end } = config.callingWindow;
    if (start < 0 || end > 24 || start >= end) {
      findings.push({
        ruleId: 'calling-window-valid',
        severity: 'error',
        message: `calling window ${start}:00-${end}:00 is not a valid range`,
      });
    } else {
      const weekday = getCallingHours(country, 3); // Wednesday
      if (weekday && (start < weekday.start || end > weekday.end)) {
        findings.push({
          ruleId: 'calling-window-within-legal-hours',
          severity: 'error',
          message: `calling window ${start}:00-${end}:00 exceeds the ${rule.name} weekday window ${weekday.start}:00-${weekday.end}:00`,
        });
      }
    }
  } else {
    findings.push({
      ruleId: 'calling-window-present',
      severity: 'warning',
      message: 'no callingWindow set; recipients could be dialed outside legal hours',
    });
  }

  // 2. Disclosure modes should be set (a disabled mode is a deliberate choice).
  const modes: Array<[string, DisclosureMode | undefined]> = [
    ['aiDisclosureMode', config.aiDisclosureMode],
    ['recordingDisclosureMode', config.recordingDisclosureMode],
  ];
  for (const [name, mode] of modes) {
    if (!mode) {
      findings.push({
        ruleId: 'disclosure-mode-set',
        severity: 'info',
        message: `${name} is unset; defaulting to state_gated`,
      });
    } else if (mode === 'never') {
      findings.push({
        ruleId: 'disclosure-mode-set',
        severity: 'warning',
        message: `${name} is 'never'; confirm this is intentional for your jurisdictions`,
      });
    }
  }

  // 3. Recording enabled but recording disclosures off in two-party targets.
  if (config.recordingEnabled && config.recordingDisclosureMode === 'never' && config.targetStates?.length) {
    findings.push({
      ruleId: 'recording-disclosure-for-targets',
      severity: 'warning',
      message: 'recording is enabled but recording disclosures are off; two-party states in targetStates may require notice [VERIFY]',
    });
  }

  return summarize(findings);
}
