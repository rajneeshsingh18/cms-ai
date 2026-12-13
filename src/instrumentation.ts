import type { Instrumentation } from 'next';

/**
 * Runs once when a server instance boots.
 * Validating the environment here makes a misconfigured deployment fail its
 * health check immediately instead of on the first admin request.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { getEnv } = await import('./lib/env');
    getEnv();
  }
}

/**
 * Called for every uncaught error in a Server Component, Route Handler,
 * Server Action or middleware. Emits one structured line that log drains
 * (Vercel, Datadog, Axiom) can alert on. To add Sentry later, call
 * `Sentry.captureRequestError(error, request, context)` here.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { logger } = await import('./lib/logger');
  const err = error as Error & { digest?: string };
  logger.error('request.unhandled_error', {
    digest: err.digest,
    error: err,
    method: request.method,
    path: request.path,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
  });
};
