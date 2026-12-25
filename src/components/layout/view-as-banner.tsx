"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Eye, X } from "lucide-react";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import {
  getAllowedViewAsOptions,
  getViewAsLabel,
  type ViewAsRole,
} from "@/lib/auth/view-as";
import { setViewAsRoleAction } from "@/app/admin/view-as-actions";

export function ViewAsBanner() {
  const router = useRouter();
  const { realIsAdmin, realIsOfficer, viewAs, refreshProfile } = useAuthProfile();
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const allowedOptions = getAllowedViewAsOptions(realIsAdmin, realIsOfficer);

  if (allowedOptions.length === 0 || !viewAs) {
    return null;
  }

  const handleRoleChange = async (nextRole: ViewAsRole | null) => {
    setPending(true);
    setError(null);
    try {
      const res = await setViewAsRoleAction(nextRole);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      await refreshProfile();
      router.refresh();
    } catch {
      setError("Failed to update preview role.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Admin role preview"
      className="sticky top-0 z-50 border-b-2 border-[#002855] bg-[#FFC72C] text-[#002855]"
    >
      <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-tech uppercase tracking-wider">
            Viewing as {getViewAsLabel(viewAs)}
          </span>
          <span className="hidden text-xs font-medium opacity-80 sm:inline">
            · UI &amp; permission preview (database RLS unchanged)
          </span>
          {error && (
            <span role="alert" className="text-[#BA0C2F]">
              {error}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="view-as-banner-select" className="sr-only">
            Switch preview role
          </label>
          <div className="relative">
            <select
              id="view-as-banner-select"
              value={viewAs}
              disabled={pending}
              onChange={(e) =>
                void handleRoleChange(e.target.value as ViewAsRole)
              }
              className="min-h-[44px] appearance-none border border-[#002855] bg-white pl-3 pr-10 font-ui text-xs font-semibold text-[#002855] disabled:opacity-60"
            >
              {allowedOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#002855]"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            disabled={pending}
            onClick={() => void handleRoleChange(null)}
            className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#002855] px-3.5 font-tech text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pending ? "Updating…" : "Exit Preview"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
