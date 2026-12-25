"use client";

import Link from "next/link";

export default function GlobalError({
  error,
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
          fontFamily: "system-ui, -apple-system, sans-serif",
          backgroundColor: "#FFFFFF",
          color: "#0B1220",
        }}
      >
        <main
          style={{
            maxWidth: "42rem",
            margin: "4rem auto",
            padding: "2rem",
            border: "1px solid #CBD5E1",
            borderTop: "3px solid #002855",
            backgroundColor: "#FFFFFF",
          }}
        >
          <p
            style={{
              fontSize: "0.75rem",
              fontWeight: 700,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#BA0C2F",
              margin: "0 0 0.75rem 0",
            }}
          >
            IEEE-HKN Beta Epsilon
          </p>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 600, margin: "0 0 0.75rem 0" }}>
            Unexpected Application Error
          </h1>
          <p style={{ fontSize: "0.95rem", lineHeight: 1.6, color: "#475569" }}>
            Something unexpected went wrong while rendering the page. Please try
            reloading.
          </p>
          {error.digest && (
            <p style={{ fontSize: "0.75rem", color: "#64748B" }}>
              Reference: {error.digest}
            </p>
          )}
          <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                backgroundColor: "#002855",
                color: "#FFFFFF",
                border: "none",
                minHeight: "44px",
                padding: "0.75rem 1.25rem",
                fontWeight: 700,
                fontSize: "0.75rem",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              Reload Page
            </button>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: "44px",
                border: "1px solid #CBD5E1",
                color: "#0B1220",
                padding: "0.75rem 1.25rem",
                fontWeight: 700,
                fontSize: "0.75rem",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                textDecoration: "none",
              }}
            >
              Return Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
