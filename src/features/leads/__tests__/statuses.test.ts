import { describe, expect, it } from "vitest";

import { Constants } from "@/lib/supabase/database.types";

import { LEAD_STATUSES, leadSchema } from "../schemas";

describe("LEAD_STATUSES", () => {
  it("lists every database status exactly once, in the agreed order", () => {
    expect([...LEAD_STATUSES].sort()).toEqual([...Constants.public.Enums.lead_status].sort());
    expect(LEAD_STATUSES).toEqual(["cold", "unqualified", "warm", "hot", "future", "junk"]);
  });
});

describe("leadSchema", () => {
  it("accepts a lead with only a mobile number and defaults to unqualified", () => {
    const parsed = leadSchema.parse({ full_name: "Asha", phone: "+91 98765 43210" });
    expect(parsed.status).toBe("unqualified");
    expect(parsed.email).toBeNull();
  });

  it("needs a mobile number or an email", () => {
    const result = leadSchema.safeParse({ full_name: "Asha", phone: "", email: "" });
    expect(result.success).toBe(false);
  });

  it("rejects old pipeline statuses", () => {
    expect(leadSchema.safeParse({ full_name: "A", phone: "9876543210", status: "converted" }).success).toBe(false);
  });
});
