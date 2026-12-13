/**
 * Contact form vocabulary, shared by the public form (client), the Server
 * Action and the admin inbox. Deliberately free of zod so the form's client
 * bundle does not pull in the validation library.
 */

export const CONTACT_TOPICS = {
  general: 'General question',
  review: 'Suggest a phone to review',
  correction: 'Report a correction',
  partnership: 'Partnerships and advertising',
} as const;

export type ContactTopic = keyof typeof CONTACT_TOPICS;

export const CONTACT_TOPIC_KEYS = Object.keys(CONTACT_TOPICS) as [ContactTopic, ...ContactTopic[]];

export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  messageMin: 20,
  messageMax: 5000,
} as const;

export type ContactField = 'name' | 'email' | 'topic' | 'message';

export interface ContactFormState {
  status: 'idle' | 'success' | 'error';
  /** Form-level message, announced in a live region. */
  message?: string;
  fieldErrors?: Partial<Record<ContactField, string>>;
  /** What was submitted, so the fields keep their text when React resets the form after the action. */
  values?: Partial<Record<ContactField, string>>;
}

export function contactTopicLabel(topic: string): string {
  return topic in CONTACT_TOPICS ? CONTACT_TOPICS[topic as ContactTopic] : topic;
}
