"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sanitizeRedirectPath } from "@/lib/auth/policy";
import { StatusLabel } from "@/components/ui/status-label";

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
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-16 sm:py-24">
      <div
        className="space-y-6 border p-6 sm:p-8"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-canvas)",
          borderTop: "4px solid #002855",
        }}
      >
        <div className="space-y-2">
          <div
            className="font-tech text-xs font-bold uppercase tracking-widest"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            IEEE-HKN Beta Epsilon Portal
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-normal">
            Sign In With Michigan Google
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Use your <span className="font-tech font-semibold">@umich.edu</span>{" "}
            Google account to access chapter events, the directory, and activity
            tracking. Pre-approved alumni and advisor emails are also supported.
          </p>
        </div>

        {errorParam === "email_not_allowed" && (
          <div
            className="space-y-1 border-l-4 p-3 text-xs"
            style={{
              borderColor: "var(--brand-scarlet)",
              backgroundColor: "var(--bg-surface)",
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
              backgroundColor: "var(--bg-surface)",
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
              backgroundColor: "var(--bg-surface)",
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
          className="inline-flex min-h-[48px] w-full items-center justify-center bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ borderBottom: "3px solid #FFC72C" }}
        >
          {loading ? "Redirecting to Google..." : "Continue With Google (@umich.edu)"}
        </button>

        {!configured && (
          <p className="font-tech text-xs" style={{ color: "var(--status-pending)" }}>
            Configure NEXT_PUBLIC_SUPABASE_URL and
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local to enable login.
          </p>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-20 font-tech text-xs uppercase">
          Loading sign-in...
        </div>
      }
    >
      <LoginCard />
    </Suspense>
  );
}
