"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Clock, Coffee, ShoppingCart } from "lucide-react";
import { useAuthProfile } from "@/components/providers/auth-profile-provider";
import { HairlineSection } from "@/components/ui/hairline-section";
import { StatusLabel } from "@/components/ui/status-label";
import {
  computeDbCafeLiveStatus,
  DB_CAFE_CATEGORIES,
  DB_CAFE_VENMO_HANDLE,
  formatPriceCents,
  type DbCafeHourRow,
  type DbCafeMenuItemRow,
} from "@/lib/cms/db-cafe-shared";
import type { DbCafePosAccess } from "@/lib/cms/db-cafe";

interface MemberStatusResponse {
  showHknPrices: boolean;
  canEdit: boolean;
  posAccess: DbCafePosAccess;
  hknPricesById: Record<string, number>;
}

interface DbCafeClientProps {
  hours: DbCafeHourRow[];
  menuItems: DbCafeMenuItemRow[];
  locationSummaryHtml: React.ReactNode;
}

export function DbCafeClient({
  hours,
  menuItems,
  locationSummaryHtml,
}: DbCafeClientProps) {
  const { profile } = useAuthProfile();
  const [memberStatus, setMemberStatus] =
    React.useState<MemberStatusResponse | null>(null);
  const [liveStatus, setLiveStatus] = React.useState<ReturnType<
    typeof computeDbCafeLiveStatus
  > | null>(null);

  React.useEffect(() => {
    setLiveStatus(computeDbCafeLiveStatus(hours));
  }, [hours]);

  React.useEffect(() => {
    if (!profile) {
      setMemberStatus(null);
      return;
    }

    let cancelled = false;
    fetch("/api/db-cafe/member-status", {
      credentials: "same-origin",
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MemberStatusResponse | null) => {
        if (!cancelled && data) setMemberStatus(data);
      })
      .catch(() => {
        // Keep public state cleanly on transient errors
      });

    return () => {
      cancelled = true;
    };
  }, [profile]);

  const groupedMenu = React.useMemo(() => {
    const map = new Map<string, DbCafeMenuItemRow[]>();
    for (const item of menuItems) {
      const cat = item.category || "Other";
      const list = map.get(cat) ?? [];
      list.push(item);
      map.set(cat, list);
    }
    return map;
  }, [menuItems]);

  const orderedCategories = React.useMemo(() => {
    return Array.from(groupedMenu.keys()).sort((a, b) => {
      const ia = DB_CAFE_CATEGORIES.indexOf(a);
      const ib = DB_CAFE_CATEGORIES.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [groupedMenu]);

  const canUseRegister = Boolean(memberStatus?.posAccess.canUseRegister);
  const canEdit = Boolean(memberStatus?.canEdit);
  const showHknPrices = Boolean(memberStatus?.showHknPrices);

  return (
    <div>
      <section className="relative overflow-hidden bg-[#002855] text-white">
        <div className="mx-auto w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14 grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <div className="border-l-4 border-[#FFC72C] pl-3 font-tech text-xs font-bold uppercase tracking-widest text-[#FFC72C]">
                Student Services · EECS Building North Campus
              </div>
              {liveStatus && (
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 font-tech text-xs font-bold uppercase tracking-wider whitespace-nowrap"
                  style={{
                    backgroundColor: liveStatus.isOpen
                      ? "rgba(255, 199, 44, 0.16)"
                      : "rgba(255, 255, 255, 0.10)",
                    border: liveStatus.isOpen
                      ? "1px solid #FFC72C"
                      : "1px solid rgba(255, 255, 255, 0.30)",
                    color: liveStatus.isOpen ? "#FFC72C" : "#E2E8F0",
                  }}
                  title={liveStatus.detail}
                >
                  {liveStatus.isOpen ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  {liveStatus.label}
                </span>
              )}
            </div>
            <h1 className="font-editorial text-3xl sm:text-5xl font-normal text-balance">
              The dB Cafe
            </h1>
            <p className="max-w-2xl text-sm sm:text-base text-slate-200 leading-relaxed">
              Student-run snacks, drinks, and hot ramen in the EECS Building.
              We accept <strong>Cash</strong> and{" "}
              <strong className="whitespace-nowrap">
                Venmo ({DB_CAFE_VENMO_HANDLE})
              </strong>
              . All proceeds fund IEEE-HKN Beta Epsilon peer tutoring, outreach,
              and student services.
            </p>

            {(canUseRegister || canEdit) && (
              <div className="flex flex-wrap gap-3 pt-1 stream-reveal">
                {canUseRegister && (
                  <Link
                    href="/db-cafe/pos"
                    className="inline-flex min-h-[44px] items-center gap-2 bg-[#FFC72C] px-5 font-ui text-xs font-bold uppercase tracking-wider text-[#002855] hover:opacity-90"
                  >
                    <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                    <span>Open dB Cafe Register →</span>
                  </Link>
                )}
                {canEdit && (
                  <Link
                    href="/admin/db-cafe"
                    className="inline-flex min-h-[44px] items-center border border-[#FFC72C] px-4 font-ui text-xs font-bold uppercase tracking-wider text-[#FFC72C] hover:bg-white/10"
                  >
                    Edit Hours &amp; Menu
                  </Link>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-2">
            <div className="ieee-wedge-corner-br overflow-hidden border border-white/20 bg-[#001B3A]">
              <Image
                src="/images/db-cafe.jpg"
                alt="The dB Cafe counter in the EECS Building at the University of Michigan"
                width={960}
                height={720}
                priority
                fetchPriority="high"
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between font-tech text-xs uppercase tracking-wider text-slate-300">
              <span>100% Proceeds Fund EECS Tutoring</span>
              <span className="text-[#FFC72C]">Cash &amp; Venmo</span>
            </div>
          </div>
        </div>

        <div className="flex w-full" aria-hidden="true">
          <div className="ieee-wedge-right h-2 w-[40%] bg-[#FFC72C]" />
          <div className="h-2 flex-1 bg-[#001B3A]" />
        </div>
      </section>

      {/* Hours & Location Split */}
      <HairlineSection title="Hours & Location">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div
              className="font-tech text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--brand-gold-ink)" }}
            >
              dB Cafe Hours
            </div>
            {hours.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                Current semester hours are being updated — stop by the EECS
                Building counter on North Campus.
              </p>
            ) : (
              <div
                className="grid gap-6 border-t pt-5 sm:grid-cols-2"
                style={{ borderColor: "var(--border-rule)" }}
              >
                {hours.map((row) => {
                  const isClosed = /^closed$/i.test(row.hours_text.trim());
                  return (
                    <div
                      key={row.id}
                      className="border-t-2 pt-4 space-y-1.5"
                      style={{
                        borderColor: isClosed
                          ? "var(--border-rule)"
                          : "var(--brand-gold)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-tech text-xs font-semibold uppercase tracking-wider"
                          style={{ color: "var(--brand-ieee-blue)" }}
                        >
                          {row.day_label}
                        </span>
                        <Clock
                          className="h-4 w-4 shrink-0"
                          style={{ color: "var(--text-muted)" }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="font-editorial text-2xl tabular-nums">
                        {row.hours_text}
                      </div>
                      {row.notes && (
                        <p
                          className="text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {row.notes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {locationSummaryHtml && (
            <div
              className="border-t-2 pt-4 space-y-3 lg:col-span-5"
              style={{ borderColor: "var(--brand-ieee-blue)" }}
            >
              <div
                className="font-tech text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--brand-ieee-blue)" }}
              >
                Location &amp; Proceeds
              </div>
              {locationSummaryHtml}
            </div>
          )}
        </div>
      </HairlineSection>

      {/* Menu Section */}
      <HairlineSection
        eyebrow="Current Pricing"
        eyebrowTone="blue"
        title="Menu & Prices"
      >
        {orderedCategories.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Menu items are being updated — stop by the EECS Building counter!
          </p>
        ) : (
          <div className="space-y-8">
            {orderedCategories.map((category) => {
              const items = groupedMenu.get(category) ?? [];
              return (
                <div key={category} className="space-y-3">
                  <div
                    className="flex items-center gap-2 border-b pb-2"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    <Coffee
                      className="h-4 w-4"
                      style={{ color: "var(--brand-ieee-blue)" }}
                      aria-hidden="true"
                    />
                    <h3 className="font-editorial text-xl font-normal">
                      {category}
                    </h3>
                  </div>

                  <div
                    className="divide-y border"
                    style={{ borderColor: "var(--border-rule)" }}
                  >
                    {items.map((item) => {
                      const hknPrice = memberStatus?.hknPricesById[item.id];
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-4 p-4"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            opacity: item.in_stock ? 1 : 0.65,
                          }}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-ui text-sm font-bold">
                                {item.name}
                              </span>
                              {!item.in_stock && (
                                <StatusLabel tone="neutral" label="Out of Stock" />
                              )}
                            </div>
                            {item.description && (
                              <p
                                className="text-xs"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                {item.description}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 text-right">
                            <div
                              className="font-tech text-sm font-bold tabular-nums"
                              style={{ color: "var(--brand-ieee-blue)" }}
                            >
                              {formatPriceCents(item.price_cents)}
                            </div>
                            {showHknPrices && hknPrice !== undefined && (
                              <div
                                className="font-tech text-xs tabular-nums"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {formatPriceCents(hknPrice)} IEEE-HKN
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </HairlineSection>
    </div>
  );
}
