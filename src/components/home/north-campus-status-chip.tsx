"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Clock } from "lucide-react";
import {
  computeDbCafeLiveStatus,
  type DbCafeHourRow,
} from "@/lib/cms/db-cafe-shared";

export function NorthCampusStatusChip({
  hours,
  semesterName,
}: {
  hours: DbCafeHourRow[];
  semesterName: string;
}) {
  const [liveStatus, setLiveStatus] = React.useState<{
    isOpen: boolean;
    label: string;
    detail: string;
  } | null>(null);

  React.useEffect(() => {
    setLiveStatus(computeDbCafeLiveStatus(hours));
  }, [hours]);

  const isOpen = Boolean(liveStatus?.isOpen);

  return (
    <Link
      href="/db-cafe"
      title={liveStatus?.detail ?? "View dB Cafe & North Campus hours"}
      className="inline-flex min-h-[44px] items-center gap-2 border px-3 py-1 font-tech text-xs font-semibold uppercase tracking-wider transition-colors hover:bg-white/10"
      style={{
        borderColor: isOpen ? "#FFC72C" : "rgba(255, 255, 255, 0.28)",
        backgroundColor: isOpen
          ? "rgba(255, 199, 44, 0.14)"
          : "rgba(0, 27, 58, 0.65)",
        color: isOpen ? "#FFC72C" : "#E2E8F0",
      }}
    >
      {isOpen ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Clock className="h-3.5 w-3.5 shrink-0 text-[#FFC72C]" aria-hidden="true" />
      )}
      <span>
        {liveStatus
          ? `North Campus · dB Cafe ${liveStatus.label}`
          : `North Campus · ${semesterName}`}
      </span>
    </Link>
  );
}
