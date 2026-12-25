"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import type { UserProfile } from "@/lib/auth/policy";
import type { ViewAsRole } from "@/lib/auth/view-as";

interface AuthProfileContextValue {
  profile: UserProfile | null;
  loaded: boolean;
  realIsAdmin: boolean;
  realIsOfficer: boolean;
  viewAs: ViewAsRole | null;
  refreshProfile: () => Promise<void>;
}

const AuthProfileContext = React.createContext<AuthProfileContextValue>({
  profile: null,
  loaded: false,
  realIsAdmin: false,
  realIsOfficer: false,
  viewAs: null,
  refreshProfile: async () => {},
});

export function useAuthProfile() {
  return React.useContext(AuthProfileContext);
}

export function AuthProfileProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [realIsAdmin, setRealIsAdmin] = React.useState(false);
  const [realIsOfficer, setRealIsOfficer] = React.useState(false);
  const [viewAs, setViewAs] = React.useState<ViewAsRole | null>(null);
  const [loaded, setLoaded] = React.useState(false);

  const refreshProfile = React.useCallback(async () => {
    try {
      const res = await fetch("/api/me", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        profile?: UserProfile | null;
        realIsAdmin?: boolean;
        realIsOfficer?: boolean;
        viewAs?: ViewAsRole | null;
      };
      setProfile(data.profile ?? null);
      setRealIsAdmin(Boolean(data.realIsAdmin));
      setRealIsOfficer(Boolean(data.realIsOfficer));
      setViewAs(data.viewAs ?? null);
    } catch {
      // Keep existing state on transient network failure
    } finally {
      setLoaded(true);
    }
  }, []);

  // Fetch once on initial mount only when a Supabase session cookie is present (P8)
  React.useEffect(() => {
    if (typeof document !== "undefined" && !document.cookie.includes("sb-")) {
      setLoaded(true);
      return;
    }
    void refreshProfile();
  }, [refreshProfile]);

  // Refresh after navigating out of auth/profile/onboarding mutations
  const prevPathRef = React.useRef(pathname);
  React.useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = pathname;
    if (
      prev !== pathname &&
      (prev.startsWith("/login") ||
        prev.startsWith("/onboarding") ||
        prev.startsWith("/profile") ||
        prev.startsWith("/auth"))
    ) {
      void refreshProfile();
    }
  }, [pathname, refreshProfile]);

  const value = React.useMemo(
    () => ({ profile, loaded, realIsAdmin, realIsOfficer, viewAs, refreshProfile }),
    [profile, loaded, realIsAdmin, realIsOfficer, viewAs, refreshProfile]
  );

  return (
    <AuthProfileContext.Provider value={value}>
      {children}
    </AuthProfileContext.Provider>
  );
}
