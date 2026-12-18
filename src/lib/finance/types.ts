export const REIMBURSEMENT_RECEIPTS_BUCKET = "reimbursement-receipts";

export const FINANCE_CATEGORIES = [
  "Corporate & Career",
  "Social & Community",
  "Service & Outreach",
  "Electee & Initiation",
  "dB Cafe & Inventory",
  "Tutoring & Advising",
  "Operations & Admin",
  "Nationals & Dues",
  "Other",
] as const;

export type FinanceCategory = (typeof FINANCE_CATEGORIES)[number] | string;

export type FinanceTxType = "revenue" | "expense";
export type FinanceTxStatus = "projected" | "confirmed" | "void";
export type FinanceTxSource = "manual" | "event" | "reimbursement" | "db_cafe";

export type ReimbursementStatus =
  | "submitted"
  | "approved"
  | "paid"
  | "rejected"
  | "withdrawn";

export type PaymentMethod =
  | "venmo"
  | "zelle"
  | "check"
  | "umich_shortcode"
  | "other";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  venmo: "Venmo",
  zelle: "Zelle",
  check: "Check",
  umich_shortcode: "UMich Shortcode",
  other: "Other",
};

export const REIMBURSEMENT_STATUS_LABELS: Record<ReimbursementStatus, string> = {
  submitted: "Submitted",
  approved: "Approved",
  paid: "Paid",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export const FINANCE_TX_STATUS_LABELS: Record<FinanceTxStatus, string> = {
  projected: "Projected",
  confirmed: "Confirmed",
  void: "Void",
};

export const FINANCE_TX_SOURCE_LABELS: Record<FinanceTxSource, string> = {
  manual: "Manual Entry",
  event: "Event",
  reimbursement: "Reimbursement",
  db_cafe: "dB Cafe POS",
};

export interface FinanceSemester {
  id: string;
  name: string;
  slug: string;
  starts_on: string | null;
  ends_on: string | null;
  is_active: boolean;
}

export interface FinanceBudgetRow {
  id: string;
  semester_id: string;
  category: string;
  allocated_cents: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FinanceTransactionRow {
  id: string;
  semester_id: string | null;
  event_id: string | null;
  reimbursement_id: string | null;
  tx_type: FinanceTxType;
  status: FinanceTxStatus;
  category: string;
  description: string;
  amount_cents: number;
  occurred_on: string;
  source: FinanceTxSource;
  created_by: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
  event_title?: string | null;
}

export interface ReimbursementRequestRow {
  id: string;
  semester_id: string | null;
  event_id: string | null;
  requester_id: string;
  title: string;
  category: string;
  amount_cents: number;
  expected_amount_cents: number | null;
  vendor: string | null;
  purchase_date: string;
  payment_method: PaymentMethod;
  payment_handle: string | null;
  notes: string | null;
  receipt_path: string | null;
  receipt_signed_url?: string | null;
  status: ReimbursementStatus;
  reviewer_id: string | null;
  reviewer_notes: string | null;
  reviewed_at: string | null;
  paid_at: string | null;
  emailed_at: string | null;
  created_at: string;
  updated_at: string;
  requester_name?: string | null;
  requester_email?: string | null;
  event_title?: string | null;
}

export interface EventFinanceRow {
  id: string;
  title: string;
  event_type: string;
  semester_id: string | null;
  expected_revenue_cents: number;
  expected_cost_cents: number;
  actual_revenue_cents: number | null;
  actual_cost_cents: number | null;
  finance_confirmed_at: string | null;
  finance_confirmed_by: string | null;
  earliest_start_time: string | null;
  latest_end_time: string | null;
}

export interface DbCafeFinanceRollup {
  netRevenueCents: number;
  cashRevenueCents: number;
  venmoRevenueCents: number;
  estimatedCogsCents: number;
  saleCount: number;
}

export interface FinanceDashboardData {
  semesters: FinanceSemester[];
  activeSemester: FinanceSemester | null;
  budgets: FinanceBudgetRow[];
  transactions: FinanceTransactionRow[];
  reimbursements: ReimbursementRequestRow[];
  events: EventFinanceRow[];
  dbCafeRollup: DbCafeFinanceRollup;
}

/**
 * Formats an integer cent amount as USD currency (e.g. 1250 -> "$12.50", -500 -> "-$5.00").
 */
export function formatCents(cents: number | null | undefined): string {
  const safe = Number.isFinite(cents) ? Math.round(Number(cents)) : 0;
  const negative = safe < 0;
  const dollars = Math.abs(safe) / 100;
  const formatted = dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return negative ? `-${formatted}` : formatted;
}

/**
 * Parses a dollar string or number (e.g. "12.50", "$1,200.00", 45) into integer cents.
 * Returns null for empty or invalid input.
 */
export function parseDollarsToCents(
  raw: string | number | null | undefined
): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    return Math.round(raw * 100);
  }
  const cleaned = raw.trim().replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return null;
  return Math.round(parsed * 100);
}
