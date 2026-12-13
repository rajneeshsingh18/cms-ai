/**
 * Pure admin authorisation policy (unit-tested; no Clerk or Next imports).
 *
 * The original app treated *any* signed-in Clerk user as an admin, and Clerk's
 * sign-in widget offers self-service sign-up by default, so anyone could
 * create an account and publish or delete posts. Admins are now an explicit
 * allow-list of Clerk user IDs.
 *
 * - Production: an empty allow-list denies everyone (fail closed).
 * - Development/test: an empty allow-list allows any signed-in user, so local
 *   setup stays one step; a warning is logged at boot.
 */
export function isAllowedAdmin(
  userId: string | null | undefined,
  allowList: readonly string[],
  nodeEnv: string,
): boolean {
  if (!userId) return false;
  if (allowList.length === 0) return nodeEnv !== 'production';
  return allowList.includes(userId);
}
