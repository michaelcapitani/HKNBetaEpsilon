"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowUp, Moon, Sun } from "lucide-react";
import type { UserProfile } from "@/lib/auth/policy";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import {
  isEditableTarget,
  resolveGoChordRoute,
  type CommandItem,
} from "@/lib/ui/shortcuts";

const ShortcutDialogs = dynamic(
  () => import("./shortcut-dialogs").then((m) => m.ShortcutDialogs),
  { ssr: false }
);

interface ShortcutOverlayContextValue {
  openPalette: () => void;
  openShortcuts: () => void;
}

const ShortcutOverlayContext = React.createContext<ShortcutOverlayContextValue>({
  openPalette: () => {},
  openShortcuts: () => {},
});

export function useShortcutOverlay() {
  return React.useContext(ShortcutOverlayContext);
}

interface KeyboardShortcutsProviderProps {
  profile?: UserProfile | null;
  children: React.ReactNode;
}

export function KeyboardShortcutsProvider({
  profile: profileProp,
  children,
}: KeyboardShortcutsProviderProps) {
  const { profile: authProfile } = useAuthProfile();
  const profile = profileProp !== undefined ? profileProp : authProfile;
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [gPending, setGPending] = React.useState(false);
  const [showBackToTop, setShowBackToTop] = React.useState(false);

  const toastTimerRef = React.useRef<number | null>(null);
  const gTimerRef = React.useRef<number | null>(null);

  const showToast = React.useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 1800);
  }, []);

  const toggleTheme = React.useCallback(() => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
    showToast(next === "dark" ? "Dark mode enabled" : "Light mode enabled");
  }, [resolvedTheme, setTheme, showToast]);

  const closePalette = React.useCallback(() => {
    setPaletteOpen(false);
  }, []);

  const closeShortcuts = React.useCallback(() => {
    setShortcutsOpen(false);
  }, []);

  const openPalette = React.useCallback(() => {
    setShortcutsOpen(false);
    setPaletteOpen(true);
  }, []);

  const openShortcuts = React.useCallback(() => {
    setPaletteOpen(false);
    setShortcutsOpen(true);
  }, []);

  React.useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const executeItem = React.useCallback(
    (item: CommandItem) => {
      closePalette();
      if (item.href) {
        router.push(item.href);
        return;
      }
      if (item.actionId === "toggle-theme") {
        toggleTheme();
      } else if (item.actionId === "open-shortcuts") {
        setShortcutsOpen(true);
      } else if (item.actionId === "report-bug") {
        const currentPath =
          typeof window !== "undefined" ? window.location.pathname : "";
        const target =
          currentPath && currentPath !== "/feedback"
            ? `/feedback?from=${encodeURIComponent(currentPath)}`
            : "/feedback";
        router.push(target);
      }
    },
    [closePalette, router, toggleTheme]
  );

  React.useEffect(() => {
    const clearG = () => {
      setGPending(false);
      if (gTimerRef.current) {
        window.clearTimeout(gTimerRef.current);
        gTimerRef.current = null;
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (paletteOpen) {
          closePalette();
        } else {
          openPalette();
        }
        return;
      }

      if (isEditableTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (paletteOpen || shortcutsOpen) return;

      if (gPending) {
        clearG();
        const route = resolveGoChordRoute(event.key, profile);
        if (route) {
          event.preventDefault();
          router.push(route);
        }
        return;
      }

      if (event.key === "d" || event.key === "D") {
        if (event.shiftKey) return;
        event.preventDefault();
        toggleTheme();
        return;
      }

      if (event.key === "/") {
        event.preventDefault();
        openPalette();
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        openShortcuts();
        return;
      }

      if (event.key === "g" && !event.shiftKey) {
        setGPending(true);
        gTimerRef.current = window.setTimeout(() => {
          setGPending(false);
        }, 1200);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [
    closePalette,
    gPending,
    openPalette,
    openShortcuts,
    paletteOpen,
    profile,
    router,
    shortcutsOpen,
    toggleTheme,
  ]);

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (gTimerRef.current) window.clearTimeout(gTimerRef.current);
    };
  }, []);

  const contextValue = React.useMemo(
    () => ({ openPalette, openShortcuts }),
    [openPalette, openShortcuts]
  );

  return (
    <ShortcutOverlayContext.Provider value={contextValue}>
      {children}

      {(paletteOpen || shortcutsOpen) && (
        <ShortcutDialogs
          paletteOpen={paletteOpen}
          shortcutsOpen={shortcutsOpen}
          profile={profile}
          onClosePalette={closePalette}
          onCloseShortcuts={closeShortcuts}
          onExecuteItem={executeItem}
        />
      )}

      {gPending && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-40 border bg-[#002855] px-3 py-2 font-tech text-xs font-semibold uppercase tracking-wider text-white shadow-lg"
          style={{ borderColor: "#FFC72C" }}
        >
          Go to… <span className="text-[#FFC72C]">H · S · R · E · L · C · M · P · V · A</span>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 flex items-center gap-2 border bg-[#002855] px-4 py-2 font-tech text-xs font-semibold uppercase tracking-wider text-white shadow-lg"
          style={{ borderColor: "#FFC72C" }}
        >
          {resolvedTheme === "dark" ? (
            <Moon className="h-3.5 w-3.5 text-[#FFC72C]" aria-hidden={true} />
          ) : (
            <Sun className="h-3.5 w-3.5 text-[#FFC72C]" aria-hidden={true} />
          )}
          <span>{toastMessage}</span>
        </div>
      )}

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          title="Back to top"
          className="fixed bottom-24 right-5 z-30 inline-flex h-11 w-11 items-center justify-center border border-[#FFC72C]/70 bg-[#002855] text-white shadow-md transition-opacity hover:opacity-90"
        >
          <ArrowUp className="h-4 w-4" aria-hidden={true} />
        </button>
      )}
    </ShortcutOverlayContext.Provider>
  );
}
