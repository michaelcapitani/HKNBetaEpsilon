"use client";

import * as React from "react";
import { Command, Keyboard, Search, X } from "lucide-react";
import type { UserProfile } from "@/lib/auth/policy";
import { useFocusTrap } from "@/lib/a11y/use-focus-trap";
import {
  filterCommandItems,
  getCommandItems,
  SHORTCUT_ENTRIES,
  type CommandItem,
} from "@/lib/ui/shortcuts";

interface ShortcutDialogsProps {
  paletteOpen: boolean;
  shortcutsOpen: boolean;
  profile: UserProfile | null;
  onClosePalette: () => void;
  onCloseShortcuts: () => void;
  onExecuteItem: (item: CommandItem) => void;
}

export function ShortcutDialogs({
  paletteOpen,
  shortcutsOpen,
  profile,
  onClosePalette,
  onCloseShortcuts,
  onExecuteItem,
}: ShortcutDialogsProps) {
  const [query, setQuery] = React.useState("");
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  const paletteRef = React.useRef<HTMLDivElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const shortcutsRef = React.useRef<HTMLDivElement | null>(null);

  const allItems = React.useMemo(() => getCommandItems(profile), [profile]);
  const filteredItems = React.useMemo(
    () => filterCommandItems(allItems, query),
    [allItems, query]
  );

  useFocusTrap(paletteOpen, paletteRef, onClosePalette);
  useFocusTrap(shortcutsOpen, shortcutsRef, onCloseShortcuts);

  React.useEffect(() => {
    if (paletteOpen) {
      setQuery("");
      setSelectedIndex(0);
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }, [paletteOpen]);

  React.useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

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
      onExecuteItem(filteredItems[selectedIndex]);
    }
  };

  let flatIndex = -1;

  return (
    <>
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overscroll-contain bg-black/50 px-4 pt-[12vh] backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClosePalette();
          }}
        >
          <div
            ref={paletteRef}
            role="dialog"
            aria-modal="true"
            aria-label="Quick Jump command palette"
            onKeyDown={handlePaletteKeyDown}
            className="stream-reveal w-full max-w-xl border shadow-2xl"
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
                onClick={onClosePalette}
                aria-label="Close command palette"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center border font-tech text-xs hover:opacity-80"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--text-muted)",
                }}
              >
                <X className="h-4 w-4" aria-hidden={true} />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto overscroll-contain py-2">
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
                      className="px-4 py-1.5 font-tech text-xs font-bold uppercase tracking-widest"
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
                          onClick={() => onExecuteItem(item)}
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
                              className="shrink-0 border px-1.5 py-0.5 font-tech text-xs font-semibold uppercase"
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
              className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 font-tech text-xs"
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

      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/50 px-4 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onCloseShortcuts();
          }}
        >
          <div
            ref={shortcutsRef}
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
            className="stream-reveal w-full max-w-lg border shadow-2xl"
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
                onClick={onCloseShortcuts}
                aria-label="Close keyboard shortcuts"
                className="inline-flex h-11 w-11 items-center justify-center border hover:opacity-80"
                style={{
                  borderColor: "var(--border-rule)",
                  color: "var(--text-muted)",
                }}
              >
                <X className="h-4 w-4" aria-hidden={true} />
              </button>
            </div>

            <div
              className="max-h-[65vh] overflow-y-auto overscroll-contain divide-y px-5 py-3"
              style={{ borderColor: "var(--border-rule)" }}
            >
              {(["General", "Navigation (G then key)"] as const).map((group) => (
                <div
                  key={group}
                  className="py-3 first:pt-1 last:pb-1 space-y-2"
                  style={{ borderColor: "var(--border-rule)" }}
                >
                  <div
                    className="font-tech text-xs font-bold uppercase tracking-widest"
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
                                    className="font-tech text-xs"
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
              className="flex items-center justify-between border-t px-5 py-3 font-tech text-xs"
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
    </>
  );
}
