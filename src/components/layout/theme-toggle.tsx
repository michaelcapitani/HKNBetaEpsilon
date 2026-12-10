"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

interface ThemeToggleProps {
  compact?: boolean;
}

/**
 * Uses explicit `.dark` CSS rules (`.theme-icon-sun` / `.theme-icon-moon`)
 * instead of a pre-mount placeholder so icons paint immediately on SSR
 * with zero blank-square flicker and deterministic specificity.
 */
export function ThemeToggle({ compact = true }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle light or dark mode (D)"
      title="Toggle light / dark mode (D)"
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border px-2.5 font-tech text-xs font-semibold uppercase tracking-wider transition-colors hover:opacity-80"
      style={{
        borderColor: "var(--border-rule)",
        color: "var(--text-primary)",
        backgroundColor: "var(--bg-canvas)",
      }}
    >
      <Sun className="theme-icon-sun h-4 w-4 shrink-0" aria-hidden={true} />
      <Moon className="theme-icon-moon h-4 w-4 shrink-0" aria-hidden={true} />
      {!compact && (
        <span className="hidden sm:inline">
          <span className="theme-label-light">Light</span>
          <span className="theme-label-dark">Dark</span>
        </span>
      )}
    </button>
  );
}
