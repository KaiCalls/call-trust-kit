/**
 * SMS keyword sets + default response copy (CTIA-standard).
 *
 * Re-exports the canonical keyword lists from compliance-rules and adds the
 * default STOP/START/HELP response messages. Hand-authored, generic copy.
 * Not legal advice.
 */

export {
  SMS_OPT_OUT_KEYWORDS,
  SMS_OPT_IN_KEYWORDS,
  SMS_HELP_KEYWORDS,
} from '@kaicalls/compliance-rules';

export const DEFAULT_SMS_RESPONSES = {
  optOut: 'You have been unsubscribed and will not receive further messages. Reply START to resubscribe.',
  optIn: 'You are subscribed to receive messages. Reply HELP for help, STOP to unsubscribe. Msg & data rates may apply.',
  help: 'For help, contact this business directly. Reply STOP to unsubscribe.',
} as const;
