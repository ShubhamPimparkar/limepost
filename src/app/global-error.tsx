"use client";

/** Last-resort error page when the root layout itself fails. Plain styles: the app CSS may not load. */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0b0c10",
          color: "#f4f5f7",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <main style={{ maxWidth: 480, padding: 24 }}>
          <h1 style={{ fontSize: 32, margin: "0 0 12px" }}>Limepost is having a moment</h1>
          <p style={{ color: "#a6acba", lineHeight: 1.6 }}>
            Something went wrong loading the site. Please try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 16,
              height: 48,
              padding: "0 24px",
              borderRadius: 999,
              border: 0,
              background: "#ffe14d",
              color: "#0b0c10",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
