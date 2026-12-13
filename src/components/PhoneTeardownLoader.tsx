'use client';

import dynamic from 'next/dynamic';

/**
 * Loads PhoneTeardown from its own chunk; it is still rendered on the server.
 *
 * Why: Next maps client modules that every public page uses (HoverPrefetchLink,
 * next/form) to the homepage's chunk, so every page downloads that chunk. A
 * static import put the teardown in it too (ADR-014). `next/dynamic` only
 * splits code when it is called from a client component, hence this file.
 */
const PhoneTeardown = dynamic(() => import('./PhoneTeardown'));

export default PhoneTeardown;
