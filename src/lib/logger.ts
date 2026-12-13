/**
 * Minimal structured logger.
 *
 * Production emits one JSON object per line, which Vercel, Fly.io, Datadog and
 * CloudWatch all parse into searchable fields without extra configuration.
 * Development prints readable lines. Swap the sink for Sentry/OTel later
 * without touching call sites.
 */
type Level = 'debug' | 'info' | 'warn' | 'error';
type Fields = Record<string, unknown>;

function serialise(value: unknown): unknown {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack?.split('\n').slice(0, 6).join('\n') };
  }
  return value;
}

function write(level: Level, event: string, fields: Fields = {}): void {
  const clean = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, serialise(value)]));
  const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info;
  if (process.env.NODE_ENV === 'production') {
    sink(JSON.stringify({ level, event, time: new Date().toISOString(), ...clean }));
  } else {
    sink(`[${level}] ${event}`, Object.keys(clean).length ? clean : '');
  }
}

export const logger = {
  debug: (event: string, fields?: Fields): void => {
    if (process.env.NODE_ENV !== 'production') write('debug', event, fields);
  },
  info: (event: string, fields?: Fields): void => write('info', event, fields),
  warn: (event: string, fields?: Fields): void => write('warn', event, fields),
  error: (event: string, fields?: Fields): void => write('error', event, fields),
};
