'use client';

/* Last-resort screen if the whole app fails to start (it replaces the root
   layout, so it can't rely on the app's CSS or fonts). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'system-ui, sans-serif', background: '#fff', color: '#0e121b' }}>
        <main style={{ maxWidth: 440, padding: 24, textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 56, fontWeight: 700, color: '#9F338E' }}>Oops</p>
          <h1 style={{ fontSize: 22, margin: '12px 0 8px' }}>CBE SSL couldn’t start</h1>
          <p style={{ margin: 0, color: '#525866', lineHeight: 1.5 }}>Something went wrong on our side. Try again in a moment. If it keeps happening, call the IT service desk on +211 920 000 100.</p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 24, padding: '10px 16px', border: 0, borderRadius: 10, background: '#9F338E', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}
          >
            Try again
          </button>
          {error.digest && <p style={{ marginTop: 16, fontSize: 12, color: '#99a0ae' }}>Reference: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
