import { describe, expect, it } from "vitest";

import { describeAuditEvent, type AuditRow } from "../activity";

const row = (over: Partial<AuditRow>): AuditRow => ({
  id: 1,
  table_name: "students",
  action: "INSERT",
  record_id: "rec-1",
  actor_id: null,
  old_data: null,
  new_data: {},
  created_at: "2026-12-16T10:00:00Z",
  ...over,
});

describe("describeAuditEvent", () => {
  it("describes a new student", () => {
    const a = describeAuditEvent(row({ new_data: { full_name: "Asha Rao", goal: "AI engineer" } }));
    expect(a).toMatchObject({ kind: "student", title: "Asha Rao", detail: "AI engineer", href: "/students/rec-1" });
  });

  it("only reports a payment as received when it becomes paid", () => {
    const paid = describeAuditEvent(
      row({
        table_name: "payments",
        action: "UPDATE",
        old_data: { status: "pending" },
        new_data: { status: "paid", amount_paise: 80000, receipt_number: "SBS-2026-000001" },
      }),
    );
    expect(paid).toMatchObject({ title: "Payment received", tag: "SBS-2026-000001", href: "/payments/rec-1" });
    expect(paid?.detail).toContain("800");

    const edited = describeAuditEvent(
      row({ table_name: "payments", action: "UPDATE", old_data: { status: "paid" }, new_data: { status: "paid" } }),
    );
    expect(edited).toBeNull();
  });

  it("describes review scheduling and completion", () => {
    expect(describeAuditEvent(row({ table_name: "reviews", new_data: { week_number: 2, attempt: 2 } }))?.detail).toBe(
      "Week 2 · attempt 2",
    );
    const done = describeAuditEvent(
      row({
        table_name: "reviews",
        action: "UPDATE",
        old_data: { status: "scheduled" },
        new_data: { status: "completed", outcome: "repeat", week_number: 1 },
      }),
    );
    expect(done).toMatchObject({ title: "Review completed", tag: "Repeat" });
  });

  it("links enrollments and orientations to the student", () => {
    expect(
      describeAuditEvent(row({ table_name: "enrollments", new_data: { student_id: "s-9", track_id: "agentic_ai" } }))
        ?.href,
    ).toBe("/students/s-9");
    expect(
      describeAuditEvent(row({ table_name: "enrollments", new_data: { student_id: "s-9", track_id: "agentic_ai" } }))
        ?.detail,
    ).toBe("Agentic AI");
  });

  it("describes expense claims and company expenses", () => {
    const claim = describeAuditEvent(
      row({ table_name: "expenses", new_data: { claimant_id: "e-1", amount_paise: 45000, title: "Cab" } }),
    );
    expect(claim).toMatchObject({
      kind: "expense",
      title: "Expense claim submitted",
      tag: "Claim",
      href: "/expenses/rec-1",
    });
    expect(claim?.detail).toContain("Cab");

    const company = describeAuditEvent(
      row({ table_name: "expenses", new_data: { claimant_id: null, title: "Vercel" } }),
    );
    expect(company).toMatchObject({ title: "Expense recorded", tag: "Company" });

    const reimbursed = describeAuditEvent(
      row({
        table_name: "expenses",
        action: "UPDATE",
        old_data: { status: "approved" },
        new_data: { status: "reimbursed", claimant_id: "e-1" },
      }),
    );
    expect(reimbursed).toMatchObject({ title: "Claim reimbursed", tag: "Reimbursed" });

    const edited = describeAuditEvent(
      row({
        table_name: "expenses",
        action: "UPDATE",
        old_data: { status: "pending" },
        new_data: { status: "pending" },
      }),
    );
    expect(edited).toBeNull();
  });

  it("ignores uninteresting or malformed rows", () => {
    expect(describeAuditEvent(row({ action: "UPDATE" }))).toBeNull();
    expect(describeAuditEvent(row({ table_name: "app_settings", action: "UPDATE" }))).toBeNull();
    expect(describeAuditEvent(row({ table_name: "orientations", new_data: "garbage" }))).toBeNull();
    expect(describeAuditEvent(row({ table_name: "reviewer_payouts", new_data: [1, 2] }))).toBeNull();
  });
});
