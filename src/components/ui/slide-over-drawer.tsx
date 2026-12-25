"use client";

import * as React from "react";
import { X } from "lucide-react";

interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Reusable native HTML <dialog class="hkn-drawer"> slide-over drawer (T3.2).
 * Top-layer focus management, Escape & guarded backdrop dismissal, and
 * overscroll containment without external modal dependencies.
 */
export function SlideOverDrawer({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: SlideOverDrawerProps) {
  const dialogRef = React.useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const pointerDownBackdropRef = React.useRef(false);
  const titleId = React.useId();

  React.useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      if (!el.open) {
        if (typeof el.showModal === "function") el.showModal();
        else el.setAttribute("open", "");
      }
      closeBtnRef.current?.focus();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="hkn-drawer"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        pointerDownBackdropRef.current = e.target === dialogRef.current;
      }}
      onClick={(e) => {
        if (
          pointerDownBackdropRef.current &&
          e.target === dialogRef.current
        ) {
          onClose();
        }
        pointerDownBackdropRef.current = false;
      }}
    >
      {open && (
        <div className="flex h-full flex-col">
          <div
            className="flex items-start justify-between gap-3 border-b p-5"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <div className="min-w-0 space-y-0.5">
              {eyebrow && (
                <div
                  className="font-tech text-xs font-bold uppercase tracking-wider"
                  style={{ color: "var(--brand-ieee-blue)" }}
                >
                  {eyebrow}
                </div>
              )}
              <h2
                id={titleId}
                className="font-editorial text-2xl font-normal leading-tight"
              >
                {title}
              </h2>
              {subtitle && (
                <p
                  className="text-xs truncate"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {subtitle}
                </p>
              )}
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center border transition-colors hover:bg-[var(--bg-canvas)]"
              style={{ borderColor: "var(--border-rule)" }}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-5">
            {children}
          </div>

          {footer && (
            <div
              className="border-t p-4"
              style={{
                borderColor: "var(--border-rule)",
                backgroundColor: "var(--bg-surface)",
              }}
            >
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
