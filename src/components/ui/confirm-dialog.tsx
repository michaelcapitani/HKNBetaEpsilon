"use client";

import * as React from "react";
import { AlertTriangle, X } from "lucide-react";

export interface ConfirmDialogOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
}

interface ConfirmDialogProps extends ConfirmDialogOptions {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Native HTML <dialog> + showModal() confirmation primitive (T1.2).
 * Provides top-layer stacking, native Escape key dismissal, backdrop click
 * dismissal, automatic focus restoration, and WCAG 2.1 AA+ contrast.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = React.useRef<HTMLDialogElement | null>(null);
  const cancelBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const pointerDownOnBackdropRef = React.useRef(false);
  const titleId = React.useId();
  const descId = React.useId();

  React.useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;

    if (open) {
      if (!el.open) {
        if (typeof el.showModal === "function") {
          el.showModal();
        } else {
          el.setAttribute("open", "");
        }
      }
      cancelBtnRef.current?.focus();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      role={tone === "danger" ? "alertdialog" : undefined}
      data-tone={tone}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="hkn-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onPointerDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === dialogRef.current;
      }}
      onClick={(e) => {
        if (
          pointerDownOnBackdropRef.current &&
          e.target === dialogRef.current
        ) {
          onCancel();
        }
        pointerDownOnBackdropRef.current = false;
      }}
    >
      <div className="p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {tone === "danger" && (
              <span
                className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center border"
                style={{
                  borderColor: "var(--brand-scarlet)",
                  color: "var(--brand-scarlet)",
                  backgroundColor: "var(--bg-surface)",
                }}
                aria-hidden="true"
              >
                <AlertTriangle className="h-4 w-4" />
              </span>
            )}
            <div className="space-y-1.5">
              <h2
                id={titleId}
                className="font-editorial text-xl font-normal leading-snug"
              >
                {title}
              </h2>
              <p
                id={descId}
                className="text-sm leading-relaxed whitespace-pre-line"
                style={{ color: "var(--text-secondary)" }}
              >
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center transition-colors hover:bg-[var(--bg-surface)]"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end"
          style={{ borderColor: "var(--border-rule)" }}
        >
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center border px-4 font-ui text-xs font-bold uppercase tracking-wider transition-colors hover:bg-[var(--bg-surface)]"
            style={{
              borderColor: "var(--border-rule)",
              color: "var(--text-primary)",
            }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`inline-flex min-h-[44px] items-center justify-center px-5 font-ui text-xs font-bold uppercase tracking-wider transition-opacity hover:opacity-90 ${
              tone === "danger"
                ? "bg-[#BA0C2F] text-white"
                : "bg-[#002855] text-white dark:bg-[#FFC72C] dark:text-[#002855]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Imperative async confirmation hook backed by native <ConfirmDialog>.
 * Replaces blocking window.confirm() calls without breaking async handler flow.
 */
export function useConfirmDialog() {
  const [request, setRequest] = React.useState<ConfirmDialogOptions | null>(
    null
  );
  const resolverRef = React.useRef<((value: boolean) => void) | null>(null);

  const settle = React.useCallback((value: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setRequest(null);
    resolve?.(value);
  }, []);

  React.useEffect(() => {
    return () => {
      if (resolverRef.current) {
        resolverRef.current(false);
        resolverRef.current = null;
      }
    };
  }, []);

  const confirm = React.useCallback((options: ConfirmDialogOptions) => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setRequest(options);
    });
  }, []);

  const dialog = (
    <ConfirmDialog
      open={Boolean(request)}
      title={request?.title ?? ""}
      description={request?.description ?? ""}
      confirmLabel={request?.confirmLabel ?? "Confirm"}
      cancelLabel={request?.cancelLabel ?? "Cancel"}
      tone={request?.tone ?? "danger"}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  );

  return { confirm, dialog };
}
