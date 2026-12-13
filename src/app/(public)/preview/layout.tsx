import type { Metadata } from 'next';

/** The preview page is a client-only scratch view of unsaved drafts; keep it out of search results. */
export const metadata: Metadata = {
  title: 'Preview',
  robots: { index: false, follow: false },
};

export default function PreviewLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <>{children}</>;
}
