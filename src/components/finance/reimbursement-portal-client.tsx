"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileUp,
  MinusCircle,
  Receipt,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  FINANCE_CATEGORIES,
  formatCents,
  PAYMENT_METHOD_LABELS,
  REIMBURSEMENT_STATUS_LABELS,
  type EventFinanceRow,
  type FinanceSemester,
  type PaymentMethod,
  type ReimbursementRequestRow,
  type ReimbursementStatus,
} from "@/lib/finance/types";
import {
  confirmEventFinancialsAction,
  submitReimbursementAction,
  withdrawReimbursementAction,
  type ReimbursementActionResult,
} from "@/app/reimbursements/actions";
import {
  compressReceiptFile,
  formatFileSize,
} from "@/lib/finance/receipt-compression";

interface ReimbursementPortalClientProps {
  activeSemester: FinanceSemester | null;
  reimbursements: ReimbursementRequestRow[];
  events: EventFinanceRow[];
  isOfficer: boolean;
  initialEventId?: string;
}

const INPUT_CLASS =
  "min-h-[44px] w-full border px-3 font-ui text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const INPUT_STYLE: React.CSSProperties = {
  borderColor: "var(--border-rule)",
  backgroundColor: "var(--bg-canvas)",
  color: "var(--text-primary)",
};
const LABEL_CLASS =
  "block font-tech text-xs font-bold uppercase tracking-wider";

const PAYMENT_PLACEHOLDERS: Record<PaymentMethod, string> = {
  venmo: "e.g. @your-venmo-handle",
  zelle: "e.g. phone number or email linked to Zelle",
  check: "e.g. Full name & mailing address for check",
  umich_shortcode: "e.g. 6-digit UMich shortcode / department chartfield",
  other: "Describe how the Treasurer should reimburse you",
};

function centsToInputValue(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toFixed(2);
}

function StatusBadge({ status }: { status: ReimbursementStatus }) {
  const palette: Record<
    ReimbursementStatus,
    { bg: string; fg: string; border: string; Icon: typeof Clock }
  > = {
    submitted: {
      bg: "var(--bg-surface)",
      fg: "var(--brand-gold-ink)",
      border: "var(--brand-gold)",
      Icon: Clock,
    },
    approved: {
      bg: "var(--bg-surface)",
      fg: "var(--brand-ieee-blue)",
      border: "var(--brand-ieee-blue)",
      Icon: CheckCircle2,
    },
    paid: {
      bg: "var(--bg-surface)",
      fg: "var(--status-approved)",
      border: "var(--status-approved)",
      Icon: BadgeCheck,
    },
    rejected: {
      bg: "var(--bg-surface)",
      fg: "var(--brand-scarlet)",
      border: "var(--brand-scarlet)",
      Icon: XCircle,
    },
    withdrawn: {
      bg: "var(--bg-surface)",
      fg: "var(--text-muted)",
      border: "var(--border-rule)",
      Icon: MinusCircle,
    },
  };
  const { bg, fg, border, Icon } = palette[status];
  return (
    <span
      className="inline-flex items-center gap-1 border px-2.5 py-0.5 font-tech text-xs font-bold uppercase tracking-wider"
      style={{
        backgroundColor: bg,
        color: fg,
        borderColor: border,
      }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{REIMBURSEMENT_STATUS_LABELS[status]}</span>
    </span>
  );
}

function guessCategoryForEventType(eventType: string): string {
  switch (eventType) {
    case "corporate":
      return "Corporate & Career";
    case "social":
      return "Social & Community";
    case "service":
      return "Service & Outreach";
    case "tutoring":
      return "Tutoring & Advising";
    case "db_cafe":
      return "dB Cafe & Inventory";
    case "induction":
    case "electee_meeting":
      return "Electee & Initiation";
    default:
      return "Other";
  }
}

export function ReimbursementPortalClient({
  activeSemester,
  reimbursements,
  events,
  isOfficer,
  initialEventId,
}: ReimbursementPortalClientProps) {
  const router = useRouter();
  const formRef = React.useRef<HTMLFormElement | null>(null);
  const formSectionRef = React.useRef<HTMLElement | null>(null);

  const [state, formAction, pending] = React.useActionState<
    ReimbursementActionResult | null,
    FormData
  >(submitReimbursementAction, null);

  const matchedInitialEvent = React.useMemo(
    () =>
      initialEventId
        ? events.find((e) => e.id === initialEventId) ?? null
        : null,
    [events, initialEventId]
  );

  // Controlled fields so officer pre-fill and ?event=<id> pre-selection work seamlessly
  const [selectedEventId, setSelectedEventId] = React.useState(
    () => matchedInitialEvent?.id ?? ""
  );
  const [title, setTitle] = React.useState(() =>
    matchedInitialEvent ? `${matchedInitialEvent.title} Expenses` : ""
  );
  const [category, setCategory] = React.useState<string>(() =>
    matchedInitialEvent
      ? guessCategoryForEventType(matchedInitialEvent.event_type)
      : FINANCE_CATEGORIES[0]
  );
  const [amount, setAmount] = React.useState("");
  const [vendor, setVendor] = React.useState("");
  const [purchaseDate, setPurchaseDate] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [paymentMethod, setPaymentMethod] =
    React.useState<PaymentMethod>("venmo");
  const [paymentHandle, setPaymentHandle] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [receiptFileName, setReceiptFileName] = React.useState<string | null>(
    null
  );
  const [compressedReceipt, setCompressedReceipt] = React.useState<File | null>(
    null
  );
  const [receiptCompressing, setReceiptCompressing] = React.useState(false);
  const [receiptError, setReceiptError] = React.useState<string | null>(null);
  const [withdrawingId, setWithdrawingId] = React.useState<string | null>(null);
  const [withdrawResult, setWithdrawResult] =
    React.useState<ReimbursementActionResult | null>(null);

  // Reset form after successful submission
  const lastStateRef = React.useRef<ReimbursementActionResult | null>(null);
  React.useEffect(() => {
    if (state && state !== lastStateRef.current) {
      lastStateRef.current = state;
      if (state.ok) {
        setSelectedEventId("");
        setTitle("");
        setAmount("");
        setVendor("");
        setNotes("");
        setReceiptFileName(null);
        setCompressedReceipt(null);
        setReceiptError(null);
        formRef.current?.reset();
        router.refresh();
      }
    }
  }, [state, router]);

  const handleReceiptChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    setReceiptError(null);
    if (!file) {
      setCompressedReceipt(null);
      setReceiptFileName(null);
      return;
    }

    if (file.type === "application/pdf") {
      setCompressedReceipt(file);
      setReceiptFileName(`${file.name} (${formatFileSize(file.size)})`);
      return;
    }

    setReceiptCompressing(true);
    setReceiptFileName(`Compressing ${file.name}…`);
    try {
      const processed = await compressReceiptFile(file);
      setCompressedReceipt(processed);
      if (processed.size < file.size) {
        setReceiptFileName(
          `${processed.name} (${formatFileSize(processed.size)}, compressed from ${formatFileSize(file.size)})`
        );
      } else {
        setReceiptFileName(
          `${processed.name} (${formatFileSize(processed.size)})`
        );
      }
    } catch (err) {
      setCompressedReceipt(null);
      setReceiptFileName(null);
      setReceiptError(
        err instanceof Error ? err.message : "Could not process receipt file."
      );
      e.target.value = "";
    } finally {
      setReceiptCompressing(false);
    }
  };

  const handleWithdraw = async (req: ReimbursementRequestRow) => {
    if (
      !window.confirm(
        `Withdraw your reimbursement request "${req.title}" (${formatCents(req.amount_cents)})?`
      )
    ) {
      return;
    }
    setWithdrawingId(req.id);
    setWithdrawResult(null);
    try {
      const res = await withdrawReimbursementAction(req.id);
      setWithdrawResult(res);
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setWithdrawingId(null);
    }
  };

  const selectedEvent = React.useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId]
  );

  // Officer: Confirm Past Event Financials panel state
  const pastEvents = React.useMemo(() => {
    const nowMs = Date.now();
    const ended = events.filter((e) => {
      const endIso = e.latest_end_time ?? e.earliest_start_time;
      return !endIso || new Date(endIso).getTime() <= nowMs;
    });
    // Sort unconfirmed first, then most recent
    return [...ended].sort((a, b) => {
      const aUnconf = a.finance_confirmed_at ? 1 : 0;
      const bUnconf = b.finance_confirmed_at ? 1 : 0;
      if (aUnconf !== bUnconf) return aUnconf - bUnconf;
      return (b.latest_end_time ?? "").localeCompare(a.latest_end_time ?? "");
    });
  }, [events]);

  const [confirmEventId, setConfirmEventId] = React.useState<string>(
    () => pastEvents[0]?.id ?? ""
  );
  const confirmEvent = React.useMemo(
    () => pastEvents.find((e) => e.id === confirmEventId) ?? null,
    [pastEvents, confirmEventId]
  );

  const [actualRevenue, setActualRevenue] = React.useState(() =>
    centsToInputValue(
      confirmEvent?.actual_revenue_cents ?? confirmEvent?.expected_revenue_cents ?? 0
    )
  );
  const [actualCost, setActualCost] = React.useState(() =>
    centsToInputValue(
      confirmEvent?.actual_cost_cents ?? confirmEvent?.expected_cost_cents ?? 0
    )
  );
  const [confirmPending, setConfirmPending] = React.useState(false);
  const [confirmResult, setConfirmResult] =
    React.useState<ReimbursementActionResult | null>(null);

  const handleSelectConfirmEvent = (nextId: string) => {
    setConfirmEventId(nextId);
    setConfirmResult(null);
    const evt = pastEvents.find((e) => e.id === nextId);
    if (evt) {
      setActualRevenue(
        centsToInputValue(evt.actual_revenue_cents ?? evt.expected_revenue_cents)
      );
      setActualCost(
        centsToInputValue(evt.actual_cost_cents ?? evt.expected_cost_cents)
      );
    }
  };

  const handleConfirmFinancials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmEventId) return;
    setConfirmPending(true);
    setConfirmResult(null);
    try {
      const res = await confirmEventFinancialsAction({
        eventId: confirmEventId,
        actualRevenue,
        actualCost,
      });
      setConfirmResult(res);
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setConfirmPending(false);
    }
  };

  const handlePrefillFromEvent = (evt: EventFinanceRow) => {
    setSelectedEventId(evt.id);
    setTitle(`${evt.title} Expenses`);
    setCategory(guessCategoryForEventType(evt.event_type));
    const costCents =
      evt.actual_cost_cents !== null && evt.actual_cost_cents > 0
        ? evt.actual_cost_cents
        : evt.expected_cost_cents > 0
          ? evt.expected_cost_cents
          : null;
    if (costCents !== null) {
      setAmount(centsToInputValue(costCents));
    }
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-10">
      {/* Officer-Only: Confirm Past Event Financials */}
      {isOfficer && (
        <section
          aria-labelledby="confirm-event-financials-heading"
          className="border p-5 sm:p-6 space-y-4"
          style={{
            borderColor: "var(--border-rule)",
            backgroundColor: "var(--bg-surface)",
            borderTop: "3px solid var(--brand-gold)",
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div
                className="flex items-center gap-1.5 font-tech text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--brand-gold-ink)" }}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Officer Action · Event Closeout</span>
              </div>
              <h2
                id="confirm-event-financials-heading"
                className="font-editorial text-2xl font-normal"
              >
                Confirm Past Event Financials
              </h2>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                After an event wraps up, record the final revenue and expenses so
                the Treasurer&apos;s semester P&amp;L stays accurate.
              </p>
            </div>
          </div>

          {pastEvents.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              No past events found for {activeSemester?.name ?? "this semester"}.
            </p>
          ) : (
            <form onSubmit={handleConfirmFinancials} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-12">
                <div className="space-y-1 md:col-span-6">
                  <label htmlFor="confirm-event-select" className={LABEL_CLASS}>
                    Select Past Event
                  </label>
                  <div className="relative">
                    <select
                      id="confirm-event-select"
                      value={confirmEventId}
                      onChange={(e) => handleSelectConfirmEvent(e.target.value)}
                      className={`${INPUT_CLASS} appearance-none pr-10`}
                      style={INPUT_STYLE}
                    >
                      {pastEvents.map((evt) => (
                        <option key={evt.id} value={evt.id}>
                          {evt.finance_confirmed_at ? "✓ " : "• "}
                          {evt.title}
                          {evt.expected_cost_cents > 0 || evt.expected_revenue_cents > 0
                            ? ` (Exp: +${formatCents(evt.expected_revenue_cents)} / -${formatCents(evt.expected_cost_cents)})`
                            : ""}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                      style={{ color: "var(--text-muted)" }}
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="space-y-1 md:col-span-3">
                  <label htmlFor="confirm-actual-rev" className={LABEL_CLASS}>
                    Actual Revenue ($)
                  </label>
                  <input
                    id="confirm-actual-rev"
                    type="text"
                    inputMode="decimal"
                    value={actualRevenue}
                    onChange={(e) => setActualRevenue(e.target.value)}
                    placeholder="0.00"
                    className={`${INPUT_CLASS} tabular-nums`}
                    style={INPUT_STYLE}
                  />
                </div>

                <div className="space-y-1 md:col-span-3">
                  <label htmlFor="confirm-actual-cost" className={LABEL_CLASS}>
                    Actual Cost ($)
                  </label>
                  <input
                    id="confirm-actual-cost"
                    type="text"
                    inputMode="decimal"
                    value={actualCost}
                    onChange={(e) => setActualCost(e.target.value)}
                    placeholder="0.00"
                    className={`${INPUT_CLASS} tabular-nums`}
                    style={INPUT_STYLE}
                  />
                </div>
              </div>

              {confirmEvent && (
                <div
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <span>
                    Expected Revenue:{" "}
                    <strong>{formatCents(confirmEvent.expected_revenue_cents)}</strong>
                  </span>
                  <span>
                    Expected Cost:{" "}
                    <strong>{formatCents(confirmEvent.expected_cost_cents)}</strong>
                  </span>
                  {confirmEvent.finance_confirmed_at && (
                    <span
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{ color: "var(--status-approved)" }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Confirmed{" "}
                      {new Date(
                        confirmEvent.finance_confirmed_at
                      ).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  )}
                </div>
              )}

              {confirmResult && (
                <p
                  role={confirmResult.ok ? "status" : "alert"}
                  className="text-sm font-medium"
                  style={{
                    color: confirmResult.ok
                      ? "var(--status-approved)"
                      : "var(--brand-scarlet)",
                  }}
                >
                  {confirmResult.message}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={confirmPending || !confirmEventId}
                  className="min-h-[44px] bg-[#002855] px-5 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-60"
                >
                  {confirmPending ? "Saving…" : "Save Confirmed Financials"}
                </button>
                {confirmEvent && (
                  <button
                    type="button"
                    onClick={() => handlePrefillFromEvent(confirmEvent)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 border px-4 font-tech text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-canvas)]"
                    style={{
                      borderColor: "var(--brand-ieee-blue)",
                      color: "var(--brand-ieee-blue)",
                    }}
                  >
                    <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Submit Reimbursement for This Event</span>
                  </button>
                )}
              </div>
            </form>
          )}
        </section>
      )}

      {/* Submit Reimbursement Request Form */}
      <section
        ref={formSectionRef}
        aria-labelledby="submit-reimbursement-heading"
        className="border p-5 sm:p-6 space-y-5"
        style={{
          borderColor: "var(--border-rule)",
          backgroundColor: "var(--bg-canvas)",
          borderTop: "3px solid #002855",
        }}
      >
        <div className="space-y-1">
          <div
            className="font-tech text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--brand-ieee-blue)" }}
          >
            New Expense Claim
          </div>
          <h2
            id="submit-reimbursement-heading"
            className="font-editorial text-2xl font-normal"
          >
            Submit a Reimbursement Request
          </h2>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            Upload your itemized receipt and payment details. Requests are
            reviewed by the IEEE-HKN Treasurer.
          </p>
        </div>

        <form
          ref={formRef}
          action={(fd) => {
            if (compressedReceipt) {
              fd.set("receipt", compressedReceipt);
            }
            formAction(fd);
          }}
          className="space-y-4"
        >
          {activeSemester && (
            <input type="hidden" name="semester_id" value={activeSemester.id} />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="reimb-event" className={LABEL_CLASS}>
                Related Chapter Event (Optional)
              </label>
              <div className="relative">
                <select
                  id="reimb-event"
                  name="event_id"
                  value={selectedEventId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedEventId(id);
                    const evt = events.find((x) => x.id === id);
                    if (evt) {
                      setCategory(guessCategoryForEventType(evt.event_type));
                      if (!title) setTitle(`${evt.title} Expenses`);
                    }
                  }}
                  className={`${INPUT_CLASS} appearance-none pr-10`}
                  style={INPUT_STYLE}
                >
                  <option value="">None / General Chapter Expense</option>
                  {events.map((evt) => (
                    <option key={evt.id} value={evt.id}>
                      {evt.title}
                      {evt.expected_cost_cents > 0
                        ? ` — Expected cost: ${formatCents(evt.expected_cost_cents)}`
                        : ""}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
              {selectedEvent && selectedEvent.expected_cost_cents > 0 && (
                <p className="text-xs tabular-nums" style={{ color: "var(--text-secondary)" }}>
                  Expected event budget:{" "}
                  <strong>{formatCents(selectedEvent.expected_cost_cents)}</strong>
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="reimb-title" className={LABEL_CLASS}>
                Expense Title *
              </label>
              <input
                id="reimb-title"
                name="title"
                required
                minLength={2}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Pizza & drinks for EECS 281 Review"
                className={INPUT_CLASS}
                style={INPUT_STYLE}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reimb-category" className={LABEL_CLASS}>
                Category *
              </label>
              <div className="relative">
                <select
                  id="reimb-category"
                  name="category"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={`${INPUT_CLASS} appearance-none pr-10`}
                  style={INPUT_STYLE}
                >
                  {FINANCE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reimb-amount" className={LABEL_CLASS}>
                Amount ($) *
              </label>
              <input
                id="reimb-amount"
                name="amount"
                type="text"
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 42.75"
                className={`${INPUT_CLASS} tabular-nums`}
                style={INPUT_STYLE}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reimb-date" className={LABEL_CLASS}>
                Purchase Date *
              </label>
              <input
                id="reimb-date"
                name="purchase_date"
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
                style={INPUT_STYLE}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reimb-vendor" className={LABEL_CLASS}>
                Vendor / Store
              </label>
              <input
                id="reimb-vendor"
                name="vendor"
                maxLength={120}
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. Costco, Joe's Pizza, Amazon"
                className={INPUT_CLASS}
                style={INPUT_STYLE}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="reimb-method" className={LABEL_CLASS}>
                Preferred Payout Method *
              </label>
              <div className="relative">
                <select
                  id="reimb-method"
                  name="payment_method"
                  required
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className={`${INPUT_CLASS} appearance-none pr-10`}
                  style={INPUT_STYLE}
                >
                  {(
                    Object.entries(PAYMENT_METHOD_LABELS) as Array<
                      [PaymentMethod, string]
                    >
                  ).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="reimb-handle" className={LABEL_CLASS}>
                Payment Handle / Payout Details
              </label>
              <input
                id="reimb-handle"
                name="payment_handle"
                maxLength={160}
                value={paymentHandle}
                onChange={(e) => setPaymentHandle(e.target.value)}
                placeholder={PAYMENT_PLACEHOLDERS[paymentMethod]}
                className={INPUT_CLASS}
                style={INPUT_STYLE}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="reimb-receipt" className={LABEL_CLASS}>
                Receipt Image or PDF (Max 5 MB)
              </label>
              <div
                className="flex flex-wrap items-center gap-3 border p-3"
                style={{
                  borderColor: "var(--border-rule)",
                  backgroundColor: "var(--bg-surface)",
                }}
              >
                <FileUp
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                  style={{ color: "var(--brand-ieee-blue)" }}
                />
                <input
                  id="reimb-receipt"
                  name="receipt"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  disabled={receiptCompressing}
                  onChange={handleReceiptChange}
                  className="min-h-[44px] min-w-0 flex-1 py-2 text-xs file:mr-3 file:border file:border-[var(--border-rule)] file:bg-[var(--bg-canvas)] file:px-3 file:py-1.5 file:font-tech file:text-xs file:font-bold file:uppercase file:text-[var(--text-primary)]"
                />
                {receiptFileName && (
                  <span
                    className="font-tech text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {receiptFileName}
                  </span>
                )}
              </div>
              {receiptError && (
                <p
                  role="alert"
                  className="text-xs font-medium"
                  style={{ color: "var(--brand-scarlet)" }}
                >
                  {receiptError}
                </p>
              )}
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Accepted: PNG, JPEG, WebP, or PDF up to 5 MB. Phone photos are
                automatically resized and compressed before upload. Receipts are
                stored privately for Treasurer &amp; SOAS review.
              </p>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="reimb-notes" className={LABEL_CLASS}>
                Notes (Optional)
              </label>
              <textarea
                id="reimb-notes"
                name="notes"
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any extra context (split receipt, attendees, tax-exempt note, etc.)"
                className={`${INPUT_CLASS} py-2`}
                style={INPUT_STYLE}
              />
            </div>
          </div>

          {state && (
            <div
              role={state.ok ? "status" : "alert"}
              className="border-l-4 px-4 py-3 text-sm font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: state.ok
                  ? "var(--status-approved)"
                  : "var(--brand-scarlet)",
                color: state.ok
                  ? "var(--status-approved)"
                  : "var(--brand-scarlet)",
              }}
            >
              {state.message}
            </div>
          )}

          <button
            type="submit"
            disabled={pending || receiptCompressing}
            className="min-h-[44px] bg-[#002855] px-6 font-ui text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#001B3A] disabled:opacity-60"
          >
            {pending
              ? "Submitting…"
              : receiptCompressing
                ? "Compressing receipt…"
                : "Submit Reimbursement Request"}
          </button>
        </form>
      </section>

      {/* My Reimbursement Requests */}
      <section aria-labelledby="my-reimbursements-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--border-rule)" }}>
          <h2
            id="my-reimbursements-heading"
            className="font-editorial text-2xl font-normal tabular-nums"
          >
            My Reimbursement Requests ({reimbursements.length})
          </h2>
          {reimbursements.length > 0 && (
            <span
              className="font-tech text-xs tabular-nums"
              style={{ color: "var(--text-muted)" }}
            >
              Total requested:{" "}
              <strong>
                {formatCents(
                  reimbursements.reduce((acc, r) => acc + r.amount_cents, 0)
                )}
              </strong>
            </span>
          )}
        </div>

        {withdrawResult && (
          <div
            role={withdrawResult.ok ? "status" : "alert"}
            className="border-l-4 px-4 py-3 text-sm font-medium"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: withdrawResult.ok
                ? "var(--status-approved)"
                : "var(--brand-scarlet)",
              color: withdrawResult.ok
                ? "var(--status-approved)"
                : "var(--brand-scarlet)",
            }}
          >
            {withdrawResult.message}
          </div>
        )}

        {reimbursements.length === 0 ? (
          <div
            className="border p-6 text-center text-sm"
            style={{
              borderColor: "var(--border-rule)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-secondary)",
            }}
          >
            You haven&apos;t submitted any reimbursement requests yet.
          </div>
        ) : (
          <div
            className="divide-y border-b"
            style={{ borderColor: "var(--border-rule)" }}
          >
            {reimbursements.map((req) => (
              <article
                key={req.id}
                className="py-4 space-y-3"
                style={{ borderColor: "var(--border-rule)" }}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-ui text-base font-bold">
                        {req.title}
                      </h3>
                      <StatusBadge status={req.status} />
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <span>{req.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Purchased {req.purchase_date}</span>
                      {req.vendor && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{req.vendor}</span>
                        </>
                      )}
                      {req.event_title && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Event: {req.event_title}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <div
                      className="font-tech text-lg font-bold tabular-nums"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      {formatCents(req.amount_cents)}
                    </div>
                    <div
                      className="font-tech text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {PAYMENT_METHOD_LABELS[req.payment_method]}
                      {req.payment_handle ? ` · ${req.payment_handle}` : ""}
                    </div>
                  </div>
                </div>

                {req.notes && (
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {req.notes}
                  </p>
                )}

                {req.reviewer_notes && (
                  <div
                    className="border-l-2 pl-3 py-1.5 text-xs"
                    style={{
                      borderColor: "var(--brand-ieee-blue)",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    <span
                      className="font-tech text-xs font-bold uppercase tracking-wider block"
                      style={{ color: "var(--brand-ieee-blue)" }}
                    >
                      Treasurer Note
                    </span>
                    <span style={{ color: "var(--text-primary)" }}>
                      {req.reviewer_notes}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span
                    className="tabular-nums"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Submitted{" "}
                    {new Date(req.created_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    {req.paid_at
                      ? ` · Paid ${new Date(req.paid_at).toLocaleDateString(
                          "en-US",
                          { month: "short", day: "numeric", year: "numeric" }
                        )}`
                      : ""}
                  </span>

                  <div className="flex flex-wrap items-center gap-3">
                    {req.receipt_signed_url && (
                      <a
                        href={req.receipt_signed_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1.5 font-tech text-xs font-bold uppercase hover:underline"
                        style={{ color: "var(--brand-ieee-blue)" }}
                      >
                        <span>View Receipt</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {req.status === "submitted" && (
                      <button
                        type="button"
                        disabled={withdrawingId === req.id}
                        onClick={() => handleWithdraw(req)}
                        className="inline-flex min-h-[44px] items-center border px-3.5 font-tech text-xs font-bold uppercase tracking-wider hover:bg-[var(--bg-surface)] disabled:opacity-60"
                        style={{
                          borderColor: "var(--border-rule)",
                          color: "var(--brand-scarlet)",
                        }}
                      >
                        {withdrawingId === req.id ? "Withdrawing…" : "Withdraw"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
