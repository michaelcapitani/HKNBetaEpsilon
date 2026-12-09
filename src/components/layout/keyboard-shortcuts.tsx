"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowUp, Command, Keyboard, Moon, Search, Sun, X } from "lucide-react";
import type { UserProfile } from "@/lib/auth/policy";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";
import {
  filterCommandItems,
  getCommandItems,
  isEditableTarget,
  resolveGoChordRoute,
  SHORTCUT_ENTRIES,
  type CommandItem,
} from "@/lib/ui/shortcuts";

const BUG_REPORT_URL =
  "https://github.com/michaelcapitani/HKNBetaEpsilon/issues/new?template=bug_report.md";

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
  const [query, setQuery] = React.useState("");
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [gPending, setGPending] = React.useState(false);
  const [showBackToTop, setShowBackToTop] = React.useState(false);

  const paletteRef = React.useRef<HTMLDivElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const shortcutsRef = React.useRef<HTMLDivElement | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);
  const gTimerRef = React.useRef<number | null>(null);

  const allItems = React.useMemo(() => getCommandItems(profile), [profile]);
  const filteredItems = React.useMemo(
    () => filterCommandItems(allItems, query),
    [allItems, query]
  );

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
    setQuery("");
    setSelectedIndex(0);
  }, []);

  const closeShortcuts = React.useCallback(() => {
    setShortcutsOpen(false);
  }, []);

  const openPalette = React.useCallback(() => {
    setShortcutsOpen(false);
    setQuery("");
    setSelectedIndex(0);
    setPaletteOpen(true);
  }, []);

  const openShortcuts = React.useCallback(() => {
    setPaletteOpen(false);
    setShortcutsOpen(true);
  }, []);

  useFocusTrap(paletteOpen, paletteRef, closePalette);
  useFocusTrap(shortcutsOpen, shortcutsRef, closeShortcuts);

  React.useEffect(() => {
    if (paletteOpen) {
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }, [paletteOpen]);

  React.useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Back-to-top scroll listener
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
        window.open(BUG_REPORT_URL, "_blank", "noopener,noreferrer");
      }
    },
    [closePalette, router, toggleTheme]
  );

  // Global keyboard handler
  React.useEffect(() => {
    const clearG = () => {
      setGPending(false);
      if (gTimerRef.current) {
        window.clearTimeout(gTimerRef.current);
        gTimerRef.current = null;
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      // Cmd+K or Ctrl+K opens/toggles palette anywhere
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (paletteOpen) {
          closePalette();
        } else {
          openPalette();
        }
        return;
      }

      // Skip all single-key shortcuts when inside inputs/textareas/selects or modals
      if (isEditableTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (paletteOpen || shortcutsOpen) return;

      // Pending "G" navigation chord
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

  const groupedItems = React.useMemo(() => {
    const groups: Array<{ name: CommandItem["group"]; items: CommandItem[] }> = [];
    for (const item of filteredItems) {
      const existing = groups.find((g) => g.name === item.group);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.push({ name: item.group, items: [item] });
      }
    }
    return groups;
  }, [filteredItems]);

  const handlePaletteKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelectedIndex((prev) =>
        filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelectedIndex((prev) =>
        filteredItems.length === 0
          ? 0
          : (prev - 1 + filteredItems.length) % filteredItems.length
      );
    } else if (event.key === "Enter" && filteredItems[selectedIndex]) {
      event.preventDefault();
      executeItem(filteredItems[selectedIndex]);
    }
  };

  let flatIndex = -1;

  return (
    <ShortcutOverlayContext.Provider value={contextValue}>
      {children}

      {/* Command Palette Modal (Cmd+K / /) */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePalette();
          }}
        >
          <div
            ref={paletteRef}
            role="dialog"
            aria-modal="true"
            aria-label="Quick Jump command palette"
            onKeyDown={handlePaletteKeyDown}
            className="w-full max-w-xl border shadow-2xl"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              borderTop: "3px solid #FFC72C",
            }}
          >
            <div
              className="flex items-center gap-3 border-b px-4 py-3"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <Search
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--brand-ieee-blue)" }}
                aria-hidden={true}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a page or action…"
                aria-label="Search pages and actions"
                className="w-full border-0! bg-transparent font-ui text-sm outline-none"
                style={{ color: "var(--text-primary)" }}
              />
              <button
                type="button"
                onClick={closePalette}
                aria-label="Close command palette"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center border font-tech text-xs hover:opacity-80"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--text-muted)",
                }}
              >
                <X className="h-4 w-4" aria-hidden={true} />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto py-2">
              {groupedItems.length === 0 ? (
                <div
                  className="px-4 py-8 text-center font-tech text-xs uppercase tracking-wider"
                  style={{ color: "var(--text-muted)" }}
                >
                  No matching pages or actions
                </div>
              ) : (
                groupedItems.map((group) => (
                  <div key={group.name} className="pb-2 last:pb-0">
                    <div
                      className="px-4 py-1.5 font-tech text-[11px] font-bold uppercase tracking-widest"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {group.name}
                    </div>
                    {group.items.map((item) => {
                      flatIndex += 1;
                      const currentIdx = flatIndex;
                      const isSelected = currentIdx === selectedIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setSelectedIndex(currentIdx)}
                          onClick={() => executeItem(item)}
                          className="flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left transition-colors"
                          style={{
                            backgroundColor: isSelected
                              ? "var(--bg-surface)"
                              : "transparent",
                            borderLeft: isSelected
                              ? "3px solid var(--brand-gold)"
                              : "3px solid transparent",
                          }}
                        >
                          <div className="min-w-0">
                            <div
                              className="font-ui text-sm font-semibold"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {item.label}
                            </div>
                            <div
                              className="truncate text-xs"
                              style={{ color: "var(--text-muted)" }}
                            >
                              {item.description}
                            </div>
                          </div>
                          {item.shortcut && (
                            <kbd
                              className="shrink-0 border px-1.5 py-0.5 font-tech text-[11px] font-semibold uppercase"
                              style={{
                                borderColor: "var(--border-rule)",
                                color: "var(--text-muted)",
                                backgroundColor: "var(--bg-canvas)",
                              }}
                            >
                              {item.shortcut}
                            </kbd>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 font-tech text-[11px]"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-muted)",
              }}
            >
              <span>↑↓ Navigate · ↵ Open · Esc Close</span>
              <span>Press D for theme · ? for all shortcuts</span>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Reference Modal (?) */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeShortcuts();
          }}
        >
          <div
            ref={shortcutsRef}
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
            className="w-full max-w-lg border shadow-2xl"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-rule)",
              borderTop: "3px solid #002855",
            }}
          >
            <div
              className="flex items-center justify-between border-b px-5 py-4"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <div className="flex items-center gap-2.5">
                <Keyboard
                  className="h-4 w-4"
                  style={{ color: "var(--brand-ieee-blue)" }}
                  aria-hidden={true}
                />
                <h2 className="font-ui text-sm font-bold uppercase tracking-wider">
                  Keyboard Shortcuts
                </h2>
              </div>
              <button
                type="button"
                onClick={closeShortcuts}
                aria-label="Close keyboard shortcuts"
                className="inline-flex h-9 w-9 items-center justify-center border hover:opacity-80"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--text-muted)",
                }}
              >
                <X className="h-4 w-4" aria-hidden={true} />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto divide-y px-5 py-3" style={{ borderColor: "var(--border-rule)" }}>
              {(["General", "Navigation (G then key)"] as const).map((group) => (
                <div
                  key={group}
                  className="py-3 first:pt-1 last:pb-1 space-y-2"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <div
                    className="font-tech text-[11px] font-bold uppercase tracking-widest"
                    style={{ color: "var(--brand-ieee-blue)" }}
                  >
                    {group}
                  </div>
                  <div className="space-y-1.5">
                    {SHORTCUT_ENTRIES.filter((s) => s.group === group).map(
                      (entry) => (
                        <div
                          key={entry.label}
                          className="flex items-center justify-between gap-4 py-1 text-sm"
                        >
                          <span style={{ color: "var(--text-secondary)" }}>
                            {entry.label}
                          </span>
                          <span className="flex items-center gap-1 shrink-0">
                            {entry.keys.map((key, idx) => (
                              <React.Fragment key={key}>
                                {idx > 0 && (
                                  <span
                                    className="font-tech text-[11px]"
                                    style={{ color: "var(--text-muted)" }}
                                  >
                                    {group === "General" ? "or" : "then"}
                                  </span>
                                )}
                                <kbd
                                  className="inline-flex min-w-[26px] items-center justify-center border px-1.5 py-0.5 font-tech text-xs font-semibold"
                                  style={{
                                    borderColor: "var(--border-rule)",
                                    backgroundColor: "var(--bg-surface)",
                                    color: "var(--text-primary)",
                                  }}
                                >
                                  {key}
                                </kbd>
                              </React.Fragment>
                            ))}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div
              className="flex items-center justify-between border-t px-5 py-3 font-tech text-[11px]"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-muted)",
              }}
            >
              <span>Disabled automatically while typing in form fields</span>
              <span className="inline-flex items-center gap-1">
                <Command className="h-3 w-3" aria-hidden={true} />K to search
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Subtle chord indicator ("G...") */}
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

      {/* Theme toggle feedback toast */}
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

      {/* Back to top button (hidden near footer so it never overlaps Report a Bug) */}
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
