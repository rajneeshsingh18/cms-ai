import { z } from 'zod';
import { AMAZON_TAG_PATTERN } from './phones/affiliate';

/**
 * Server environment validation.
 *
 * `parseEnv` is pure (unit-tested); `getEnv` memoises it for the process.
 * `instrumentation.ts` calls `getEnv()` when the server boots so a bad
 * deployment fails immediately instead of on the first admin action.
 *
 * Legacy variable names from the original project are still accepted so an
 * existing deployment keeps working, but they log a deprecation warning:
 *   NEXT_PUBLIC_GEMINI_API_KEY      -> GEMINI_API_KEY   (was shipped to browsers!)
 *   NEXT_PUBLIC_GEMINI_MODEL        -> GEMINI_MODEL
 *   NEXT_PUBLIC_CLOUDINARY_API_KEY  -> CLOUDINARY_API_KEY
 */

/** Treats empty strings as "unset", which is how most hosts represent a blank variable. */
const optional = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string({ required_error: 'DATABASE_URL is required' })
    .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL must be a postgres:// connection string'),
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: optional.refine(
    (value) => value === undefined || value.startsWith('pk_'),
    'NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY must start with pk_',
  ),
  CLERK_SECRET_KEY: optional.refine(
    (value) => value === undefined || value.startsWith('sk_'),
    'CLERK_SECRET_KEY must start with sk_',
  ),
  ADMIN_USER_IDS: optional.transform((value) =>
    (value ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  ),
  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,
  CLOUDINARY_UPLOAD_FOLDER: optional.transform((value) => value ?? 'cms-ai-project'),
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: optional.transform((value) => value ?? 'gemini-2.5-flash'),
  /** Amazon Associates tracking ID, added as `tag=` to amazon.in store links when a page renders. */
  AMAZON_ASSOCIATE_TAG: optional.refine(
    (value) => value === undefined || AMAZON_TAG_PATTERN.test(value),
    'AMAZON_ASSOCIATE_TAG must be an Associates tracking ID such as myblog-21',
  ),
});

export type ServerEnv = z.infer<typeof schema>;

export interface ParseEnvResult {
  env: ServerEnv;
  warnings: string[];
}

/** Validates a raw environment record. Throws with every problem listed at once. */
export function parseEnv(source: Record<string, string | undefined>): ParseEnvResult {
  const warnings: string[] = [];
  const legacy = (current: string, old: string): string | undefined => {
    if (source[current]) return source[current];
    if (source[old]) {
      warnings.push(`${old} is deprecated; rename it to ${current}.`);
      return source[old];
    }
    return undefined;
  };

  const result = schema.safeParse({
    ...source,
    GEMINI_API_KEY: legacy('GEMINI_API_KEY', 'NEXT_PUBLIC_GEMINI_API_KEY'),
    GEMINI_MODEL: legacy('GEMINI_MODEL', 'NEXT_PUBLIC_GEMINI_MODEL'),
    CLOUDINARY_CLOUD_NAME: source.CLOUDINARY_CLOUD_NAME ?? source.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: legacy('CLOUDINARY_API_KEY', 'NEXT_PUBLIC_CLOUDINARY_API_KEY'),
  });

  if (!result.success) {
    const details = result.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid environment variables:\n${details.join('\n')}`);
  }

  const env = result.data;
  if (env.NODE_ENV === 'production' && env.ADMIN_USER_IDS.length === 0) {
    warnings.push('ADMIN_USER_IDS is empty: the admin area will refuse every user in production.');
  }
  if (!env.GEMINI_API_KEY) warnings.push('GEMINI_API_KEY is not set: AI writing tools are disabled.');
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    warnings.push('Cloudinary credentials are incomplete: image uploads are disabled.');
  }
  return { env, warnings };
}

let cached: ServerEnv | undefined;

/** Returns the validated server environment, validating (and logging warnings) once per process. */
export function getEnv(): ServerEnv {
  if (!cached) {
    const { env, warnings } = parseEnv(process.env);
    for (const warning of warnings) console.warn(`[env] ${warning}`);
    cached = env;
  }
  return cached;
}
