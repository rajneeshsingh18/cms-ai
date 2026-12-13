'use client';

/** Last-resort boundary for errors thrown in the root layout itself. Must render its own <html>. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: 'system-ui, sans-serif',
          display: 'grid',
          placeItems: 'center',
          minHeight: '100vh',
          margin: 0,
          background: '#fffbeb',
        }}
      >
        <main role="alert" style={{ textAlign: 'center', padding: 24 }}>
          <h1>Something went wrong</h1>
          <p>Please refresh the page.{error.digest ? ` Reference: ${error.digest}` : ''}</p>
          <button
            type="button"
            onClick={reset}
            style={{ padding: '8px 16px', border: '2px solid #000', background: '#000', color: '#fffbeb' }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
