import { describe, expect, it } from "vitest";
import {
  buildFinanceLedgerCsv,
  computeCategoryBudgetRollup,
  computeFinanceSummary,
  type FinanceBudgetLike,
  type FinanceEventLike,
  type FinanceReimbursementLike,
  type FinanceTransactionLike,
} from "./calculations";

describe("finance calculations", () => {
  describe("computeFinanceSummary", () => {
    it("computes confirmed, projected, net profit, dB Cafe revenue, and pending reimbursements", () => {
      const transactions: FinanceTransactionLike[] = [
        {
          tx_type: "revenue",
          status: "confirmed",
          category: "Corporate",
          description: "Tech Talk Sponsor",
          amount_cents: 150000,
          occurred_on: "2026-10-01",
          source: "manual",
        },
        {
          tx_type: "expense",
          status: "confirmed",
          category: "Social",
          description: "Pizza for Mixer",
          amount_cents: 42500,
          occurred_on: "2026-10-03",
          source: "reimbursement",
        },
        {
          tx_type: "expense",
          status: "projected",
          category: "Initiation",
          description: "Banquet Deposit",
          amount_cents: 60000,
          occurred_on: "2026-11-15",
          source: "manual",
        },
        {
          tx_type: "expense",
          status: "void",
          category: "Social",
          description: "Duplicate Entry",
          amount_cents: 99999,
          occurred_on: "2026-10-04",
          source: "manual",
        },
      ];

      const events: FinanceEventLike[] = [
        {
          id: "evt-upcoming",
          expected_revenue_cents: 50000,
          expected_cost_cents: 20000,
          finance_confirmed_at: null,
        },
        {
          id: "evt-confirmed",
          expected_revenue_cents: 10000,
          expected_cost_cents: 10000,
          actual_revenue_cents: 12000,
          actual_cost_cents: 8000,
          finance_confirmed_at: "2026-10-10T12:00:00Z",
        },
      ];

      const reimbursements: FinanceReimbursementLike[] = [
        { amount_cents: 12500, status: "submitted" },
        { amount_cents: 7500, status: "approved" },
        { amount_cents: 42500, status: "paid" },
        { amount_cents: 3000, status: "rejected" },
      ];

      const summary = computeFinanceSummary(
        transactions,
        events,
        reimbursements,
        34500
      );

      // Confirmed revenue: 150000 + 12000 (confirmed evt) + 34500 (dB Cafe) = 196500
      expect(summary.confirmedRevenueCents).toBe(196500);
      // Confirmed expense: 42500 + 8000 (confirmed evt) = 50500
      expect(summary.confirmedExpenseCents).toBe(50500);
      expect(summary.netProfitCents).toBe(146000);

      // Projected revenue: 50000 (upcoming evt)
      expect(summary.projectedRevenueCents).toBe(50000);
      // Projected expense: 60000 (projected tx) + 20000 (upcoming evt) = 80000
      expect(summary.projectedExpenseCents).toBe(80000);
      // Projected net: (196500 + 50000) - (50500 + 80000) = 116000
      expect(summary.projectedNetCents).toBe(116000);

      // Pending reimbursements: submitted (12500) + approved (7500)
      expect(summary.pendingReimbursementsCount).toBe(2);
      expect(summary.pendingReimbursementsCents).toBe(20000);
      expect(summary.dbCafeRevenueCents).toBe(34500);
    });

    it("does not double-count events that already have matching ledger transactions", () => {
      const transactions: FinanceTransactionLike[] = [
        {
          tx_type: "expense",
          status: "confirmed",
          category: "Events",
          description: "Confirmed Event Cost",
          amount_cents: 15000,
          occurred_on: "2026-10-10",
          source: "event",
          event_id: "evt-1",
        },
        {
          tx_type: "expense",
          status: "projected",
          category: "Events",
          description: "Projected Event Cost",
          amount_cents: 25000,
          occurred_on: "2026-11-10",
          source: "event",
          event_id: "evt-2",
        },
      ];

      const events: FinanceEventLike[] = [
        {
          id: "evt-1",
          expected_revenue_cents: 0,
          expected_cost_cents: 10000,
          actual_revenue_cents: 0,
          actual_cost_cents: 15000,
          finance_confirmed_at: "2026-10-11T00:00:00Z",
        },
        {
          id: "evt-2",
          expected_revenue_cents: 0,
          expected_cost_cents: 25000,
          finance_confirmed_at: null,
        },
      ];

      const summary = computeFinanceSummary(transactions, events, [], 0);
      expect(summary.confirmedExpenseCents).toBe(15000);
      expect(summary.projectedExpenseCents).toBe(25000);
    });

    it("handles empty inputs cleanly", () => {
      const summary = computeFinanceSummary([], [], [], 0);
      expect(summary).toEqual({
        confirmedRevenueCents: 0,
        confirmedExpenseCents: 0,
        netProfitCents: 0,
        projectedRevenueCents: 0,
        projectedExpenseCents: 0,
        projectedNetCents: 0,
        pendingReimbursementsCents: 0,
        pendingReimbursementsCount: 0,
        dbCafeRevenueCents: 0,
      });
    });
  });

  describe("computeCategoryBudgetRollup", () => {
    it("rolls up confirmed and projected spend per category and surfaces unbudgeted spend", () => {
      const budgets: FinanceBudgetLike[] = [
        { category: "Social", allocated_cents: 100000, notes: "Mixers & food" },
        { category: "Outreach", allocated_cents: 50000, notes: null },
      ];
      const transactions: FinanceTransactionLike[] = [
        {
          tx_type: "expense",
          status: "confirmed",
          category: "Social",
          description: "Snacks",
          amount_cents: 30000,
          occurred_on: "2026-09-20",
          source: "manual",
        },
        {
          tx_type: "expense",
          status: "projected",
          category: "Social",
          description: "End-of-term party",
          amount_cents: 45500,
          occurred_on: "2026-12-01",
          source: "event",
        },
        {
          tx_type: "revenue",
          status: "confirmed",
          category: "Social",
          description: "Ticket sales (ignored for spend)",
          amount_cents: 20000,
          occurred_on: "2026-09-21",
          source: "manual",
        },
        {
          tx_type: "expense",
          status: "void",
          category: "Outreach",
          description: "Voided",
          amount_cents: 99900,
          occurred_on: "2026-09-22",
          source: "manual",
        },
        {
          tx_type: "expense",
          status: "confirmed",
          category: "Merchandise",
          description: "Unbudgeted T-shirts",
          amount_cents: 25000,
          occurred_on: "2026-10-01",
          source: "reimbursement",
        },
      ];

      const rollup = computeCategoryBudgetRollup(budgets, transactions);
      expect(rollup).toEqual([
        {
          category: "Social",
          allocatedCents: 100000,
          confirmedSpentCents: 30000,
          projectedSpentCents: 45500,
          totalCommittedCents: 75500,
          remainingCents: 24500,
          percentUsed: 75.5,
          notes: "Mixers & food",
        },
        {
          category: "Outreach",
          allocatedCents: 50000,
          confirmedSpentCents: 0,
          projectedSpentCents: 0,
          totalCommittedCents: 0,
          remainingCents: 50000,
          percentUsed: 0,
          notes: null,
        },
        {
          category: "Merchandise",
          allocatedCents: 0,
          confirmedSpentCents: 25000,
          projectedSpentCents: 0,
          totalCommittedCents: 25000,
          remainingCents: -25000,
          percentUsed: 100,
          notes: null,
        },
      ]);
    });
  });

  describe("buildFinanceLedgerCsv", () => {
    it("escapes commas, quotes, newlines, and spreadsheet formulas per RFC-4180", () => {
      const transactions: FinanceTransactionLike[] = [
        {
          tx_type: "revenue",
          status: "confirmed",
          category: "Corporate",
          description: 'Sponsor "Gold", Fall 2026',
          amount_cents: 250000,
          occurred_on: "2026-09-15",
          source: "manual",
          event_id: null,
          reimbursement_id: null,
        },
        {
          tx_type: "expense",
          status: "confirmed",
          category: "Social",
          description: "=SUM(A1:A5)\nLine 2",
          amount_cents: 4299,
          occurred_on: "2026-09-18",
          source: "reimbursement",
          event_id: "evt-1",
          reimbursement_id: "reimb-9",
        },
      ];

      const csv = buildFinanceLedgerCsv(transactions);
      const lines = csv.split("\r\n");

      expect(lines[0]).toBe(
        "Date,Type,Status,Category,Description,Amount (USD),Source,Event ID,Reimbursement ID"
      );
      expect(lines[1]).toBe(
        '2026-09-15,revenue,confirmed,Corporate,"Sponsor ""Gold"", Fall 2026",2500.00,manual,,'
      );
      // Row 2 contains an embedded newline inside quotes
      expect(csv).toContain(
        '2026-09-18,expense,confirmed,Social,"\'=SUM(A1:A5)\nLine 2",-42.99,reimbursement,evt-1,reimb-9'
      );
    });
  });
});
