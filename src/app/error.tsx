"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
      <div
        className="border p-8 space-y-5"
        style={{
          borderColor: "var(--border-rule)",
          borderTop: "3px solid #A6192E",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        <div
          className="font-tech text-xs font-bold uppercase tracking-widest"
          style={{ color: "var(--brand-scarlet)" }}
        >
          Something Went Wrong
        </div>
        <h1 className="font-editorial text-3xl font-normal">
          We couldn&apos;t load this page right now
        </h1>
        <p
          className="text-sm leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          A temporary connection or server error occurred while loading this
          view. You can try again, or return to the Beta Epsilon home page.
        </p>
        {error.digest && (
          <p className="font-tech text-xs" style={{ color: "var(--text-muted)" }}>
            Error reference: {error.digest}
          </p>
        )}
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[44px] items-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white hover:opacity-90"
            style={{ borderBottom: "3px solid #FFC72C" }}
          >
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center border px-5 font-ui text-xs font-bold uppercase tracking-wider hover:opacity-80"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
