import type { Metadata } from 'next';
import NewPostForm from './NewPostForm';

export const metadata: Metadata = { title: 'New post' };

/**
 * Server page wrapper. The previous version was itself a 'use client' page
 * that imported the Gemini SDK and API key into the browser bundle, and its
 * `{ post }` props did not match Next's page props, which failed `next build`.
 */
export default function NewPostPage(): React.JSX.Element {
  return <NewPostForm />;
}
