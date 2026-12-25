"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, Settings } from "lucide-react";

interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
}

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function safeInternalHref(href: string | null): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
  return null;
}

export function NotificationBell() {
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    []
  );
  const [unreadCount, setUnreadCount] = React.useState(0);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);

  const fetchNotifications = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        notifications?: NotificationItem[];
        unreadCount?: number;
      };
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
      }
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
    } catch {
      // Fail silently when offline or unmigrated
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  React.useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        void fetchNotifications();
      }
      return next;
    });
  };

  const markRead = async (id: string) => {
    const target = notifications.find((n) => n.id === id);
    if (!target || target.read_at) return;

    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: nowIso } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
    } catch {
      // Leave optimistic state; next open will resync
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: nowIso }))
    );
    setUnreadCount(0);

    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
    } catch {
      void fetchNotifications();
    } finally {
      setMarkingAll(false);
    }
  };

  const badgeLabel = unreadCount > 9 ? "9+" : String(unreadCount);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
        aria-expanded={open}
        aria-haspopup="menu"
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center border transition-colors hover:bg-[var(--bg-surface)]"
        style={{
          borderColor: open ? "var(--brand-gold)" : "var(--border-rule)",
          backgroundColor: "var(--bg-canvas)",
          color: "var(--text-primary)",
        }}
      >
        <Bell className="h-4 w-4" aria-hidden={true} />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 inline-flex min-h-[20px] min-w-[20px] items-center justify-center rounded-[2px] px-1 font-tech text-xs font-bold leading-none text-white"
            style={{ backgroundColor: "var(--brand-scarlet)" }}
          >
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications panel"
          className="absolute right-0 top-full z-40 mt-1.5 w-80 max-w-[calc(100vw-2rem)] border shadow-lg"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-rule)",
            borderTop: "2px solid #FFC72C",
          }}
        >
          <div
            className="flex items-center justify-between gap-2 border-b px-3.5 py-2.5"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <div className="font-ui text-xs font-bold uppercase tracking-wider">
              Notifications
              {unreadCount > 0 ? ` (${unreadCount})` : ""}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                disabled={markingAll}
                className="inline-flex min-h-[44px] items-center gap-1 font-tech text-xs font-semibold hover:underline disabled:opacity-50"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto overscroll-contain divide-y" style={{ borderColor: "var(--border-rule)" }}>
            {loading && notifications.length === 0 ? (
              <div
                className="px-4 py-6 text-center text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                Loading notifications...
              </div>
            ) : notifications.length === 0 ? (
              <div
                className="px-4 py-6 text-center text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                You&apos;re all caught up. No notifications yet.
              </div>
            ) : (
              notifications.map((item) => {
                const href = safeInternalHref(item.href);
                const isUnread = !item.read_at;
                const inner = (
                  <div
                    className="space-y-1 px-3.5 py-3 transition-colors hover:bg-[var(--bg-surface)]"
                    style={{
                      borderLeft: isUnread
                        ? "3px solid var(--brand-ieee-blue)"
                        : "3px solid transparent",
                      backgroundColor: isUnread
                        ? "color-mix(in srgb, var(--brand-ieee-blue) 5%, var(--bg-canvas))"
                        : "var(--bg-canvas)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-xs leading-snug ${isUnread ? "font-bold" : "font-medium"}`}
                        style={{ color: "var(--text-primary)" }}
                      >
                        {item.title}
                      </span>
                      <span
                        className="shrink-0 font-tech text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {formatRelativeTime(item.created_at)}
                      </span>
                    </div>
                    {item.body && (
                      <p
                        className="line-clamp-2 text-xs leading-relaxed"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {item.body}
                      </p>
                    )}
                  </div>
                );

                return href ? (
                  <Link
                    key={item.id}
                    href={href}
                    onClick={() => {
                      void markRead(item.id);
                      setOpen(false);
                    }}
                    className="block"
                  >
                    {inner}
                  </Link>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void markRead(item.id)}
                    className="block w-full text-left"
                  >
                    {inner}
                  </button>
                );
              })
            )}
          </div>

          <div
            className="border-t px-3.5 py-2"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <Link
              href="/profile#notifications"
              onClick={() => setOpen(false)}
              className="flex min-h-[44px] items-center justify-center gap-1.5 font-ui text-xs font-semibold hover:underline"
              style={{ color: "var(--brand-ieee-blue)" }}
            >
              <Settings className="h-3.5 w-3.5" aria-hidden={true} />
              <span>Email notification preferences</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
