/**
 * AI-voice disclosure templates.
 *
 * Snippet variants for telling a caller they're speaking with an AI assistant.
 * Hand-authored, generic copy — adapt to your brand and verify against the
 * disclosure rules for the caller's jurisdiction. Not legal advice.
 */

export type DisclosureVariant = 'standard' | 'detailed' | 'brief';

export interface AIDisclosureTemplate {
  id: DisclosureVariant;
  label: string;
  text: string;
}

export const AI_DISCLOSURE_TEMPLATES: Record<DisclosureVariant, AIDisclosureTemplate> = {
  standard: {
    id: 'standard',
    label: 'Standard',
    text: 'You are speaking with an AI assistant for this business.',
  },
  detailed: {
    id: 'detailed',
    label: 'Detailed',
    text: 'This call is being handled by an AI assistant and may be recorded for quality purposes. You can ask to speak with a person at any time.',
  },
  brief: {
    id: 'brief',
    label: 'Brief',
    text: 'This is an AI-assisted call.',
  },
};

export function getAIDisclosureTemplate(variant: DisclosureVariant = 'standard'): AIDisclosureTemplate {
  return AI_DISCLOSURE_TEMPLATES[variant];
}
