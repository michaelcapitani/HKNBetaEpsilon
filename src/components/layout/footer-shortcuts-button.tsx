"use client";

import { Keyboard } from "lucide-react";
import { useShortcutOverlay } from "./keyboard-shortcuts";

export function FooterShortcutsButton() {
  const { openShortcuts } = useShortcutOverlay();

  return (
    <button
      type="button"
      onClick={openShortcuts}
      className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-xs font-medium text-[#CBD5E1] transition-colors hover:text-white"
      title="View keyboard shortcuts (?)"
    >
      <Keyboard className="h-3.5 w-3.5" aria-hidden={true} />
      <span>Shortcuts</span>
      <kbd className="border border-white/25 px-1.5 py-0.5 font-tech text-[10px] text-[#FFC72C]">
        ?
      </kbd>
    </button>
  );
}
