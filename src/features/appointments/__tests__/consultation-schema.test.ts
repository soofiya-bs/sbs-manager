import { describe, expect, it } from "vitest";

import { consultationSchema } from "../schemas";

const base = { scheduled_at: "2026-12-20T15:30", duration_minutes: "60", mode: "online", topic: "Discovery call" };

describe("consultationSchema", () => {
  it("accepts a prospect with just a name and stores the time in UTC", () => {
    const r = consultationSchema.safeParse({ ...base, contact_name: "Ravi" });
    expect(r.success).toBe(true);
    expect(r.data?.scheduled_at).toBe("2026-12-20T10:00:00.000Z");
    expect(r.data?.status).toBe("scheduled");
  });

  it("needs a client or a contact name", () => {
    const r = consultationSchema.safeParse(base);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["contact_name"]);
  });

  it("rejects a project without its client", () => {
    const r = consultationSchema.safeParse({
      ...base,
      contact_name: "Ravi",
      project_id: "6f1c8a52-3b0e-4d8a-9b9e-0c6f2b7d1a11",
    });
    expect(r.success).toBe(false);
  });

  it("only allows https meeting links", () => {
    expect(
      consultationSchema.safeParse({ ...base, contact_name: "R", meeting_link: "javascript:alert(1)" }).success,
    ).toBe(false);
  });

  it("keeps only the field for the chosen way of meeting", () => {
    const r = consultationSchema.parse({
      ...base,
      mode: "phone",
      contact_name: "R",
      meeting_link: "https://meet.example.com/x",
      location: "Office",
    });
    expect(r.meeting_link).toBeNull();
    expect(r.location).toBeNull();
  });

  it("rejects odd durations", () => {
    expect(consultationSchema.safeParse({ ...base, contact_name: "R", duration_minutes: "7" }).success).toBe(false);
  });
});
