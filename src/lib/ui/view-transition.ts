/**
 * Progressive View Transition helper (T3.3).
 * Uses the native View Transitions API for smooth crossfades when supported,
 * and gracefully falls back to an immediate update when unsupported or when
 * the user prefers reduced motion.
 */
export function runViewTransition(update: () => void): void {
  if (
    typeof document === "undefined" ||
    typeof window === "undefined" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    update();
    return;
  }

  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => unknown;
  };

  if (typeof doc.startViewTransition === "function") {
    doc.startViewTransition(update);
  } else {
    update();
  }
}
