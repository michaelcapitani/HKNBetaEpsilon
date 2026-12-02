"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border px-3 font-tech text-xs font-semibold uppercase tracking-wider transition-opacity hover:opacity-80"
      style={{
        borderColor: "var(--border-rule)",
        color: "var(--text-primary)",
        backgroundColor: "var(--bg-canvas)",
      }}
    >
      {mounted ? (
        isDark ? (
          <>
            <Sun className="h-4 w-4 shrink-0" aria-hidden={true} />
            <span className="hidden sm:inline">Light</span>
          </>
        ) : (
          <>
            <Moon className="h-4 w-4 shrink-0" aria-hidden={true} />
            <span className="hidden sm:inline">Dark</span>
          </>
        )
      ) : (
        <span className="h-4 w-4" aria-hidden={true} />
      )}
    </button>
  );
}
