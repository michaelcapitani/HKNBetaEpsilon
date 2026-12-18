import { createServiceRoleClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  REIMBURSEMENT_RECEIPTS_BUCKET,
  type DbCafeFinanceRollup,
  type EventFinanceRow,
  type FinanceBudgetRow,
  type FinanceDashboardData,
  type FinanceSemester,
  type FinanceTransactionRow,
  type ReimbursementRequestRow,
} from "@/lib/finance/types";

const EMPTY_DB_CAFE_ROLLUP: DbCafeFinanceRollup = {
  netRevenueCents: 0,
  cashRevenueCents: 0,
  venmoRevenueCents: 0,
  estimatedCogsCents: 0,
  saleCount: 0,
};

async function getFinanceClient() {
  const svc = createServiceRoleClient();
  if (svc) return svc;
  return createServerSupabaseClient();
}

/**
 * Aggregates dB Cafe POS net revenue (sales + signed returns/voids) and estimated COGS
 * for the given semester date window (or all-time if starts_on/ends_on are absent).
 */
export async function getDbCafeFinanceRollup(
  semester: Pick<FinanceSemester, "starts_on" | "ends_on"> | null
): Promise<DbCafeFinanceRollup> {
  const client = await getFinanceClient();
  if (!client) return EMPTY_DB_CAFE_ROLLUP;

  let query = client
    .from("db_cafe_transactions")
    .select(
      "transaction_type, total_cents, payment_method, unit_cost_cents, quantity, created_at"
    )
    .in("transaction_type", ["sale", "return", "void"]);

  if (semester?.starts_on) {
    query = query.gte("created_at", `${semester.starts_on}T00:00:00Z`);
  }
  if (semester?.ends_on) {
    query = query.lte("created_at", `${semester.ends_on}T23:59:59Z`);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to query db_cafe_transactions: ${error.message}`);
  }
  if (!data) return EMPTY_DB_CAFE_ROLLUP;

  let netRevenueCents = 0;
  let cashRevenueCents = 0;
  let venmoRevenueCents = 0;
  let estimatedCogsCents = 0;
  let saleCount = 0;

  for (const row of data) {
    const cents = Number(row.total_cents ?? 0);
    netRevenueCents += cents;
    if (row.payment_method === "cash") cashRevenueCents += cents;
    if (row.payment_method === "venmo") venmoRevenueCents += cents;
    estimatedCogsCents +=
      Number(row.unit_cost_cents ?? 0) * Number(row.quantity ?? 0);
    if (row.transaction_type === "sale") saleCount += 1;
  }

  return {
    netRevenueCents,
    cashRevenueCents,
    venmoRevenueCents,
    estimatedCogsCents,
    saleCount,
  };
}

/**
 * Generates short-lived signed URLs for private reimbursement receipts.
 */
async function attachReceiptSignedUrls(
  rows: ReimbursementRequestRow[],
  ownerProfileId?: string
): Promise<ReimbursementRequestRow[]> {
  const allowedPrefix = ownerProfileId ? `receipts/${ownerProfileId}/` : null;
  const isAllowedPath = (p: string): boolean => {
    const trimmed = p.trim();
    if (!trimmed) return false;
    if (allowedPrefix && !trimmed.startsWith(allowedPrefix)) return false;
    return true;
  };

  const paths = Array.from(
    new Set(
      rows
        .map((r) => r.receipt_path)
        .filter((p): p is string => Boolean(p && isAllowedPath(p)))
    )
  );
  if (paths.length === 0) return rows;

  const client = await getFinanceClient();
  if (!client) return rows;

  const { data, error } = await client.storage
    .from(REIMBURSEMENT_RECEIPTS_BUCKET)
    .createSignedUrls(paths, 60 * 60);

  if (error) {
    console.error(
      "[finance] createSignedUrls failed for reimbursement receipts:",
      error.message
    );
    return rows;
  }

  if (!data) return rows;
  const urlByPath = new Map<string, string>();
  for (const item of data) {
    if (item.path && item.signedUrl) {
      urlByPath.set(item.path, item.signedUrl);
    }
  }

  return rows.map((r) => ({
    ...r,
    receipt_signed_url:
      r.receipt_path && isAllowedPath(r.receipt_path)
        ? (urlByPath.get(r.receipt_path) ?? null)
        : null,
  }));
}

/**
 * Loads the complete Admin Treasury & Finance dashboard dataset for a semester
 * (defaults to the active semester if `semesterId` is omitted).
 */
export async function getFinanceDashboardData(
  semesterId?: string | null
): Promise<FinanceDashboardData> {
  const client = await getFinanceClient();
  if (!client) {
    return {
      semesters: [],
      activeSemester: null,
      budgets: [],
      transactions: [],
      reimbursements: [],
      events: [],
      dbCafeRollup: EMPTY_DB_CAFE_ROLLUP,
    };
  }

  const { data: semRows, error: semError } = await client
    .from("semesters")
    .select("id, name, slug, starts_on, ends_on, is_active")
    .order("starts_on", { ascending: false, nullsFirst: false });

  if (semError) {
    throw new Error(`Failed to load semesters: ${semError.message}`);
  }

  const semesters = (semRows ?? []) as FinanceSemester[];
  const activeSemester =
    (semesterId ? semesters.find((s) => s.id === semesterId) : null) ??
    semesters.find((s) => s.is_active) ??
    semesters[0] ??
    null;

  const activeId = activeSemester?.id ?? null;

  const [budgetsRes, txRes, reimbRes, eventsRes, dbCafeRollup] =
    await Promise.all([
      activeId
        ? client
            .from("finance_budgets")
            .select(
              "id, semester_id, category, allocated_cents, notes, created_at, updated_at"
            )
            .eq("semester_id", activeId)
            .order("category", { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      activeId
        ? client
            .from("finance_transactions")
            .select(
              "id, semester_id, event_id, reimbursement_id, tx_type, status, category, description, amount_cents, occurred_on, source, created_by, confirmed_by, confirmed_at, created_at, updated_at, event:events(title)"
            )
            .or(`semester_id.eq.${activeId},semester_id.is.null`)
            .order("occurred_on", { ascending: false })
            .order("created_at", { ascending: false })
        : client
            .from("finance_transactions")
            .select(
              "id, semester_id, event_id, reimbursement_id, tx_type, status, category, description, amount_cents, occurred_on, source, created_by, confirmed_by, confirmed_at, created_at, updated_at, event:events(title)"
            )
            .order("occurred_on", { ascending: false }),
      activeId
        ? client
            .from("reimbursement_requests")
            .select(
              "id, semester_id, event_id, requester_id, title, category, amount_cents, expected_amount_cents, vendor, purchase_date, payment_method, payment_handle, notes, receipt_path, status, reviewer_id, reviewer_notes, reviewed_at, paid_at, emailed_at, created_at, updated_at, requester:profiles!reimbursement_requests_requester_id_fkey(full_name, email), event:events(title)"
            )
            .or(`semester_id.eq.${activeId},semester_id.is.null`)
            .order("created_at", { ascending: false })
        : client
            .from("reimbursement_requests")
            .select(
              "id, semester_id, event_id, requester_id, title, category, amount_cents, expected_amount_cents, vendor, purchase_date, payment_method, payment_handle, notes, receipt_path, status, reviewer_id, reviewer_notes, reviewed_at, paid_at, emailed_at, created_at, updated_at, requester:profiles!reimbursement_requests_requester_id_fkey(full_name, email), event:events(title)"
            )
            .order("created_at", { ascending: false }),
      activeId
        ? client
            .from("events")
            .select(
              "id, title, event_type, semester_id, expected_revenue_cents, expected_cost_cents, actual_revenue_cents, actual_cost_cents, finance_confirmed_at, finance_confirmed_by, event_shifts(start_time, end_time)"
            )
            .eq("semester_id", activeId)
            .order("created_at", { ascending: false })
        : client
            .from("events")
            .select(
              "id, title, event_type, semester_id, expected_revenue_cents, expected_cost_cents, actual_revenue_cents, actual_cost_cents, finance_confirmed_at, finance_confirmed_by, event_shifts(start_time, end_time)"
            )
            .order("created_at", { ascending: false })
            .limit(100),
      getDbCafeFinanceRollup(activeSemester),
    ]);

  if (budgetsRes.error) {
    throw new Error(`Failed to load finance_budgets: ${budgetsRes.error.message}`);
  }
  if (txRes.error) {
    throw new Error(`Failed to load finance_transactions: ${txRes.error.message}`);
  }
  if (reimbRes.error) {
    throw new Error(`Failed to load reimbursement_requests: ${reimbRes.error.message}`);
  }
  if (eventsRes.error) {
    throw new Error(`Failed to load finance events: ${eventsRes.error.message}`);
  }

  const budgets = (budgetsRes.data ?? []) as FinanceBudgetRow[];

  const transactions: FinanceTransactionRow[] = (txRes.data ?? []).map(
    (row: Record<string, unknown>) => {
      const evt = Array.isArray(row.event) ? row.event[0] : row.event;
      return {
        ...(row as unknown as FinanceTransactionRow),
        event_title:
          evt && typeof (evt as { title?: unknown }).title === "string"
            ? (evt as { title: string }).title
            : null,
      };
    }
  );

  const rawReimbursements: ReimbursementRequestRow[] = (reimbRes.data ?? []).map(
    (row: Record<string, unknown>) => {
      const req = Array.isArray(row.requester)
        ? row.requester[0]
        : row.requester;
      const evt = Array.isArray(row.event) ? row.event[0] : row.event;
      return {
        ...(row as unknown as ReimbursementRequestRow),
        requester_name:
          req && typeof (req as { full_name?: unknown }).full_name === "string"
            ? (req as { full_name: string }).full_name
            : null,
        requester_email:
          req && typeof (req as { email?: unknown }).email === "string"
            ? (req as { email: string }).email
            : null,
        event_title:
          evt && typeof (evt as { title?: unknown }).title === "string"
            ? (evt as { title: string }).title
            : null,
      };
    }
  );

  const reimbursements = await attachReceiptSignedUrls(rawReimbursements);

  const events: EventFinanceRow[] = (eventsRes.data ?? []).map(
    (row: Record<string, unknown>) => {
      const shifts = Array.isArray(row.event_shifts)
        ? (row.event_shifts as Array<{ start_time?: string; end_time?: string }>)
        : [];
      const starts = shifts
        .map((s) => s.start_time)
        .filter((s): s is string => Boolean(s))
        .sort();
      const ends = shifts
        .map((s) => s.end_time)
        .filter((s): s is string => Boolean(s))
        .sort();
      return {
        id: String(row.id),
        title: String(row.title ?? ""),
        event_type: String(row.event_type ?? "other"),
        semester_id: (row.semester_id as string | null) ?? null,
        expected_revenue_cents: Number(row.expected_revenue_cents ?? 0),
        expected_cost_cents: Number(row.expected_cost_cents ?? 0),
        actual_revenue_cents:
          row.actual_revenue_cents === null ||
          row.actual_revenue_cents === undefined
            ? null
            : Number(row.actual_revenue_cents),
        actual_cost_cents:
          row.actual_cost_cents === null || row.actual_cost_cents === undefined
            ? null
            : Number(row.actual_cost_cents),
        finance_confirmed_at: (row.finance_confirmed_at as string | null) ?? null,
        finance_confirmed_by: (row.finance_confirmed_by as string | null) ?? null,
        earliest_start_time: starts[0] ?? null,
        latest_end_time: ends[ends.length - 1] ?? null,
      };
    }
  );

  return {
    semesters,
    activeSemester,
    budgets,
    transactions,
    reimbursements,
    events,
    dbCafeRollup,
  };
}

/**
 * Loads a member's own reimbursement requests + active semester events
 * (for the `/reimbursements` portal).
 */
export async function getMemberReimbursementsData(profileId: string): Promise<{
  activeSemester: FinanceSemester | null;
  reimbursements: ReimbursementRequestRow[];
  events: EventFinanceRow[];
}> {
  const client = await getFinanceClient();
  if (!client) {
    return { activeSemester: null, reimbursements: [], events: [] };
  }

  const { data: semRows, error: semError } = await client
    .from("semesters")
    .select("id, name, slug, starts_on, ends_on, is_active")
    .order("starts_on", { ascending: false, nullsFirst: false });

  if (semError) {
    throw new Error(`Failed to load semesters: ${semError.message}`);
  }

  const semesters = (semRows ?? []) as FinanceSemester[];
  const activeSemester =
    semesters.find((s) => s.is_active) ?? semesters[0] ?? null;

  const [reimbRes, eventsRes] = await Promise.all([
    client
      .from("reimbursement_requests")
      .select(
        "id, semester_id, event_id, requester_id, title, category, amount_cents, expected_amount_cents, vendor, purchase_date, payment_method, payment_handle, notes, receipt_path, status, reviewer_id, reviewer_notes, reviewed_at, paid_at, emailed_at, created_at, updated_at, event:events(title)"
      )
      .eq("requester_id", profileId)
      .order("created_at", { ascending: false }),
    activeSemester
      ? client
          .from("events")
          .select(
            "id, title, event_type, semester_id, expected_revenue_cents, expected_cost_cents, actual_revenue_cents, actual_cost_cents, finance_confirmed_at, finance_confirmed_by, event_shifts(start_time, end_time)"
          )
          .eq("semester_id", activeSemester.id)
          .order("created_at", { ascending: false })
      : client
          .from("events")
          .select(
            "id, title, event_type, semester_id, expected_revenue_cents, expected_cost_cents, actual_revenue_cents, actual_cost_cents, finance_confirmed_at, finance_confirmed_by, event_shifts(start_time, end_time)"
          )
          .order("created_at", { ascending: false })
          .limit(60),
  ]);

  if (reimbRes.error) {
    throw new Error(`Failed to load reimbursement_requests: ${reimbRes.error.message}`);
  }
  if (eventsRes.error) {
    throw new Error(`Failed to load finance events: ${eventsRes.error.message}`);
  }

  const rawReimbursements: ReimbursementRequestRow[] = (reimbRes.data ?? []).map(
    (row: Record<string, unknown>) => {
      const evt = Array.isArray(row.event) ? row.event[0] : row.event;
      return {
        ...(row as unknown as ReimbursementRequestRow),
        event_title:
          evt && typeof (evt as { title?: unknown }).title === "string"
            ? (evt as { title: string }).title
            : null,
      };
    }
  );

  const reimbursements = await attachReceiptSignedUrls(rawReimbursements, profileId);

  const events: EventFinanceRow[] = (eventsRes.data ?? []).map(
    (row: Record<string, unknown>) => {
      const shifts = Array.isArray(row.event_shifts)
        ? (row.event_shifts as Array<{ start_time?: string; end_time?: string }>)
        : [];
      const starts = shifts
        .map((s) => s.start_time)
        .filter((s): s is string => Boolean(s))
        .sort();
      const ends = shifts
        .map((s) => s.end_time)
        .filter((s): s is string => Boolean(s))
        .sort();
      return {
        id: String(row.id),
        title: String(row.title ?? ""),
        event_type: String(row.event_type ?? "other"),
        semester_id: (row.semester_id as string | null) ?? null,
        expected_revenue_cents: Number(row.expected_revenue_cents ?? 0),
        expected_cost_cents: Number(row.expected_cost_cents ?? 0),
        actual_revenue_cents:
          row.actual_revenue_cents === null ||
          row.actual_revenue_cents === undefined
            ? null
            : Number(row.actual_revenue_cents),
        actual_cost_cents:
          row.actual_cost_cents === null || row.actual_cost_cents === undefined
            ? null
            : Number(row.actual_cost_cents),
        finance_confirmed_at: (row.finance_confirmed_at as string | null) ?? null,
        finance_confirmed_by: (row.finance_confirmed_by as string | null) ?? null,
        earliest_start_time: starts[0] ?? null,
        latest_end_time: ends[ends.length - 1] ?? null,
      };
    }
  );

  return { activeSemester, reimbursements, events };
}
