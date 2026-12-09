"use client";

/**
 * Legacy top dropdown subnav — superseded by the persistent role-filtered
 * AdminSidebar rendered in src/app/admin/layout.tsx.
 * Kept as a zero-height export so existing sub-pages remain backwards-compatible.
 */
export function AdminSubnav({ activePath: _activePath }: { activePath: string }) {
  void _activePath;
  return null;
}
