import 'server-only';
import { GoogleGenAI } from '@google/genai';
import { marked } from 'marked';
import { getEnv } from './env';
import { sanitizePostHtml } from './sanitize';

/**
 * Server-only Gemini client.
 *
 * The original `gemini-service.ts` was imported by client components and read
 * `NEXT_PUBLIC_GEMINI_API_KEY`, which inlined the API key into public
 * JavaScript (`/_next/static/chunks/...`). It also threw at import time when
 * the key was missing, crashing any page that imported it. This module is
 * guarded by `server-only`, initialises lazily, and times out.
 */

export class AiNotConfiguredError extends Error {
  constructor() {
    super('AI features are not configured. Set GEMINI_API_KEY.');
    this.name = 'AiNotConfiguredError';
  }
}

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const { GEMINI_API_KEY } = getEnv();
  if (!GEMINI_API_KEY) throw new AiNotConfiguredError();
  client ??= new GoogleGenAI({ apiKey: GEMINI_API_KEY, httpOptions: { timeout: 60_000 } });
  return client;
}

export function isAiConfigured(): boolean {
  return Boolean(getEnv().GEMINI_API_KEY);
}

/** Plain-text completion for short outputs (meta descriptions, tag lists). */
export async function generateText(prompt: string): Promise<string> {
  const response = await getClient().models.generateContent({ model: getEnv().GEMINI_MODEL, contents: prompt });
  return (response.text ?? '').trim();
}

/**
 * Long-form completion rendered to sanitised HTML. Markdown is converted with
 * `marked` (GFM tables, lists, code) rather than the old hand-written regex
 * converter, which produced invalid nesting and a <br> on every newline.
 */
export async function generateHtml(prompt: string): Promise<string> {
  const markdown = await generateText(prompt);
  const withoutFence = markdown.replace(/^```(?:html|markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i, '$1');
  const html = await marked.parse(withoutFence, { gfm: true });
  return sanitizePostHtml(html);
}
