export interface FinanceTransactionLike {
  id?: string;
  tx_type: "revenue" | "expense";
  status: "projected" | "confirmed" | "void";
  category: string;
  description: string;
  amount_cents: number;
  occurred_on: string;
  source: string;
  event_id?: string | null;
  reimbursement_id?: string | null;
}

export interface FinanceEventLike {
  id?: string;
  expected_revenue_cents: number;
  expected_cost_cents: number;
  actual_revenue_cents?: number | null;
  actual_cost_cents?: number | null;
  finance_confirmed_at?: string | null;
}

export interface FinanceReimbursementLike {
  id?: string;
  amount_cents: number;
  status: string;
}

export interface FinanceBudgetLike {
  id?: string;
  category: string;
  allocated_cents: number;
  notes?: string | null;
}

export interface FinanceSummary {
  confirmedRevenueCents: number;
  confirmedExpenseCents: number;
  netProfitCents: number;
  projectedRevenueCents: number;
  projectedExpenseCents: number;
  projectedNetCents: number;
  pendingReimbursementsCents: number;
  pendingReimbursementsCount: number;
  dbCafeRevenueCents: number;
}

export interface CategoryBudgetRollup {
  category: string;
  allocatedCents: number;
  confirmedSpentCents: number;
  projectedSpentCents: number;
  totalCommittedCents: number;
  remainingCents: number;
  percentUsed: number;
  notes: string | null;
}

function safeCents(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.round(value);
}

/**
 * Aggregates semester P&L across manual/event/reimbursement transactions,
 * event expected vs. actual financials (deduplicated against event-linked
 * ledger rows), pending reimbursements, and auto-synced dB Cafe POS sales.
 */
export function computeFinanceSummary(
  transactions: readonly FinanceTransactionLike[],
  events: readonly FinanceEventLike[],
  reimbursements: readonly FinanceReimbursementLike[],
  dbCafeRevenueCents = 0
): FinanceSummary {
  const safeDbCafeCents = Math.max(0, safeCents(dbCafeRevenueCents));

  let confirmedRevenueCents = safeDbCafeCents;
  let confirmedExpenseCents = 0;
  let projectedRevenueCents = 0;
  let projectedExpenseCents = 0;

  const confirmedEventIds = new Set<string>();
  const projectedEventIds = new Set<string>();

  for (const tx of transactions) {
    if (tx.status === "void") continue;
    const cents = Math.max(0, safeCents(tx.amount_cents));

    if (tx.status === "confirmed") {
      if (tx.event_id) confirmedEventIds.add(tx.event_id);
      if (tx.tx_type === "revenue") {
        confirmedRevenueCents += cents;
      } else {
        confirmedExpenseCents += cents;
      }
    } else if (tx.status === "projected") {
      if (tx.event_id) projectedEventIds.add(tx.event_id);
      if (tx.tx_type === "revenue") {
        projectedRevenueCents += cents;
      } else {
        projectedExpenseCents += cents;
      }
    }
  }

  for (const evt of events) {
    const evtId = evt.id ?? null;
    if (evt.finance_confirmed_at) {
      if (evtId && confirmedEventIds.has(evtId)) continue;
      confirmedRevenueCents += Math.max(0, safeCents(evt.actual_revenue_cents));
      confirmedExpenseCents += Math.max(0, safeCents(evt.actual_cost_cents));
    } else {
      if (evtId && (confirmedEventIds.has(evtId) || projectedEventIds.has(evtId))) {
        continue;
      }
      projectedRevenueCents += Math.max(0, safeCents(evt.expected_revenue_cents));
      projectedExpenseCents += Math.max(0, safeCents(evt.expected_cost_cents));
    }
  }

  let pendingReimbursementsCents = 0;
  let pendingReimbursementsCount = 0;
  for (const req of reimbursements) {
    if (req.status === "submitted" || req.status === "approved") {
      pendingReimbursementsCount += 1;
      pendingReimbursementsCents += Math.max(0, safeCents(req.amount_cents));
    }
  }

  const netProfitCents = confirmedRevenueCents - confirmedExpenseCents;
  const projectedNetCents =
    confirmedRevenueCents +
    projectedRevenueCents -
    (confirmedExpenseCents + projectedExpenseCents);

  return {
    confirmedRevenueCents,
    confirmedExpenseCents,
    netProfitCents,
    projectedRevenueCents,
    projectedExpenseCents,
    projectedNetCents,
    pendingReimbursementsCents,
    pendingReimbursementsCount,
    dbCafeRevenueCents: safeDbCafeCents,
  };
}

/**
 * Computes per-category budget vs. confirmed + projected expense spend.
 * Includes every configured budget category plus any unbudgeted categories
 * that have non-void expenses so no spend is ever hidden.
 */
export function computeCategoryBudgetRollup(
  budgets: readonly FinanceBudgetLike[],
  transactions: readonly FinanceTransactionLike[]
): CategoryBudgetRollup[] {
  const confirmedByCategory = new Map<string, number>();
  const projectedByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.status === "void" || tx.tx_type !== "expense") continue;
    const key = tx.category.trim() || "Uncategorized";
    const cents = Math.max(0, safeCents(tx.amount_cents));
    if (tx.status === "confirmed") {
      confirmedByCategory.set(key, (confirmedByCategory.get(key) ?? 0) + cents);
    } else if (tx.status === "projected") {
      projectedByCategory.set(key, (projectedByCategory.get(key) ?? 0) + cents);
    }
  }

  const seen = new Set<string>();
  const rows: CategoryBudgetRollup[] = [];

  const buildRow = (
    category: string,
    allocatedCents: number,
    notes: string | null
  ): CategoryBudgetRollup => {
    const confirmedSpentCents = confirmedByCategory.get(category) ?? 0;
    const projectedSpentCents = projectedByCategory.get(category) ?? 0;
    const totalCommittedCents = confirmedSpentCents + projectedSpentCents;
    const remainingCents = allocatedCents - totalCommittedCents;
    const percentUsed =
      allocatedCents > 0
        ? Math.round((totalCommittedCents / allocatedCents) * 1000) / 10
        : totalCommittedCents > 0
          ? 100
          : 0;

    return {
      category,
      allocatedCents,
      confirmedSpentCents,
      projectedSpentCents,
      totalCommittedCents,
      remainingCents,
      percentUsed,
      notes,
    };
  };

  for (const b of budgets) {
    const cat = b.category.trim() || "Uncategorized";
    if (seen.has(cat)) continue;
    seen.add(cat);
    rows.push(buildRow(cat, Math.max(0, safeCents(b.allocated_cents)), b.notes ?? null));
  }

  const unbudgeted = new Set<string>([
    ...confirmedByCategory.keys(),
    ...projectedByCategory.keys(),
  ]);
  for (const cat of Array.from(unbudgeted).sort((a, b) => a.localeCompare(b))) {
    if (seen.has(cat)) continue;
    rows.push(buildRow(cat, 0, null));
  }

  return rows;
}

function escapeCsvCell(value: string, guardFormula = false): string {
  let str = value;
  if (guardFormula && /^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatSignedUsd(txType: "revenue" | "expense", amountCents: number): string {
  const dollars = (Math.max(0, safeCents(amountCents)) / 100).toFixed(2);
  return txType === "expense" && amountCents > 0 ? `-${dollars}` : dollars;
}

/**
 * Builds an RFC-4180 escaped CSV ledger export suitable for UMich SOAS
 * and IEEE-HKN Nationals financial reporting.
 */
export function buildFinanceLedgerCsv(
  transactions: readonly FinanceTransactionLike[]
): string {
  const headers = [
    "Date",
    "Type",
    "Status",
    "Category",
    "Description",
    "Amount (USD)",
    "Source",
    "Event ID",
    "Reimbursement ID",
  ];

  const lines = [headers.map((h) => escapeCsvCell(h)).join(",")];

  for (const tx of transactions) {
    const row = [
      escapeCsvCell(tx.occurred_on ?? ""),
      escapeCsvCell(tx.tx_type),
      escapeCsvCell(tx.status),
      escapeCsvCell(tx.category ?? "", true),
      escapeCsvCell(tx.description ?? "", true),
      escapeCsvCell(formatSignedUsd(tx.tx_type, tx.amount_cents)),
      escapeCsvCell(tx.source ?? ""),
      escapeCsvCell(tx.event_id ?? ""),
      escapeCsvCell(tx.reimbursement_id ?? ""),
    ];
    lines.push(row.join(","));
  }

  return lines.join("\r\n");
}
