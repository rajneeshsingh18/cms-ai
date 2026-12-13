import 'server-only';
import { PrismaClient } from '@prisma/client';

/**
 * One PrismaClient per process. In development, Next.js hot reload re-evaluates
 * modules, so the client is parked on globalThis to avoid exhausting
 * connections. On serverless with Neon, use the *pooled* connection string
 * (`-pooler` host) with `?pgbouncer=true&connection_limit=1`; see
 * PROJECT_DOCUMENTATION.md §Deployment.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
