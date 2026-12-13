import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { isAllowedAdmin } from './admin-policy';
import { getEnv } from './env';

export interface AdminSession {
  userId: string;
}

export type AdminStatus =
  { status: 'signed-out' } | { status: 'forbidden'; userId: string } | { status: 'admin'; session: AdminSession };

/** Resolves who is calling and whether they may use the admin area (deduplicated per request). */
export const getAdminStatus = cache(async (): Promise<AdminStatus> => {
  const { userId } = await auth();
  if (!userId) return { status: 'signed-out' };
  const { ADMIN_USER_IDS, NODE_ENV } = getEnv();
  return isAllowedAdmin(userId, ADMIN_USER_IDS, NODE_ENV)
    ? { status: 'admin', session: { userId } }
    : { status: 'forbidden', userId };
});

/**
 * Returns the admin session or null. Every Server Action and admin API route
 * must call this (or {@link requireAdmin}) first: Server Actions are public
 * HTTP endpoints, and a layout-level check does not protect them.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const result = await getAdminStatus();
  return result.status === 'admin' ? result.session : null;
}

export class AuthorizationError extends Error {
  constructor(message = 'Not authorized.') {
    super(message);
    this.name = 'AuthorizationError';
  }
}

/** Like {@link getAdminSession} but throws, for code paths with no error channel. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) throw new AuthorizationError();
  return session;
}

/**
 * Guard for admin *pages* that read data. The admin layout shows a 403 screen,
 * but layouts are not re-run on client-side navigations (partial RSC
 * requests), so a signed-in user outside ADMIN_USER_IDS could otherwise fetch
 * a page's payload directly. Non-admins get a 404, which reveals nothing.
 */
export async function requireAdminPage(): Promise<AdminSession> {
  const result = await getAdminStatus();
  if (result.status === 'admin') return result.session;
  if (result.status === 'signed-out') redirect('/sign-in');
  notFound();
}
