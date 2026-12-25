"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sanitizeRedirectPath } from "@/lib/auth/policy";
import { StatusLabel } from "@/components/ui/status-label";

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.61H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.11c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

function LoginCard() {
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));
  const errorParam = searchParams.get("error");
  const [loading, setLoading] = React.useState(false);
  const [clientError, setClientError] = React.useState<string | null>(null);
  const configured = isSupabaseConfigured();

  async function handleGoogleSignIn() {
    setClientError(null);
    setLoading(true);
    try {
      const { createBrowserSupabaseClient } = await import(
        "@/lib/supabase/client"
      );
      const supabase = createBrowserSupabaseClient();
      const origin = window.location.origin;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (error) {
        setClientError(error.message);
        setLoading(false);
      }
    } catch (err) {
      setClientError(
        err instanceof Error ? err.message : "Unable to start Google sign-in."
      );
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full px-4 py-12 sm:px-6 sm:py-20 lg:px-10 xl:px-14">
      <div
        className="grid gap-12 border-t-2 pt-10 lg:grid-cols-12 lg:items-start"
        style={{ borderColor: "var(--brand-ieee-blue)" }}
      >
        <div className="space-y-5 lg:col-span-7">
          <div
            className="font-tech text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            IEEE-HKN Beta Epsilon Portal
          </div>
          <h1 className="font-editorial text-3xl font-normal sm:text-4xl">
            Sign in with Michigan Google
          </h1>
          <p
            className="text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Use your <strong className="font-semibold">@umich.edu</strong> Google
            account (or an allowlisted alumni/advisor email) to access the chapter
            portal.
          </p>

          <ul
            className="space-y-2 border-t pt-4 text-sm"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-secondary)",
            }}
          >
            <li>· RSVP for chapter events, tutoring shifts, and QR check-in</li>
            <li>· Track electee and active member credit progress</li>
            <li>· Opt into the chapter Résumé Book and member directory</li>
          </ul>
        </div>

        <div
          className="space-y-5 border p-6 sm:p-8 lg:col-span-5"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
          }}
        >
          {errorParam === "email_not_allowed" && (
            <div
              className="space-y-1 border-l-4 p-3 text-xs"
              style={{
                borderColor: "var(--brand-scarlet)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <StatusLabel tone="alert" label="Account Not Authorized" />
              <p style={{ color: "var(--text-secondary)" }}>
                Sign-in requires an <strong>@umich.edu</strong> email address or
                an Admin-allowlisted alumni/advisor email. Contact an officer if
                your account needs access.
              </p>
            </div>
          )}

          {errorParam === "auth_failed" && (
            <div
              className="space-y-1 border-l-4 p-3 text-xs"
              style={{
                borderColor: "var(--brand-scarlet)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <StatusLabel tone="alert" label="Sign-In Failed" />
              <p style={{ color: "var(--text-secondary)" }}>
                Could not complete Google authentication. Please try again.
              </p>
            </div>
          )}

          {clientError && (
            <div
              className="border-l-4 p-3 text-xs"
              style={{
                borderColor: "var(--brand-scarlet)",
                backgroundColor: "var(--bg-canvas)",
                color: "var(--text-secondary)",
              }}
            >
              {clientError}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || !configured}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 border border-[#CBD5E1] bg-white px-5 font-ui text-sm font-semibold text-[#0B1220] shadow-xs transition-colors hover:bg-[#F5F7FA] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <GoogleMark />
            <span>
              {loading
                ? "Redirecting to Google..."
                : "Continue with Google (@umich.edu)"}
            </span>
          </button>

          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            New electees are guided through a brief profile setup on first sign-in
            and automatically returned to any event check-in link.
          </p>

          {!configured && (
            <p className="font-tech text-xs" style={{ color: "var(--brand-gold-ink)" }}>
              Configure NEXT_PUBLIC_SUPABASE_URL and
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local to enable login.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-20 font-ui text-sm">
          Loading sign-in...
        </div>
      }
    >
      <LoginCard />
    </Suspense>
  );
}
