import { describe, expect, it } from "vitest";

import { Constants } from "@/lib/supabase/database.types";

import { LEAD_STATUSES } from "../schemas";

describe("LEAD_STATUSES", () => {
  it("lists every database status exactly once", () => {
    expect([...LEAD_STATUSES].sort()).toEqual([...Constants.public.Enums.lead_status].sort());
  });

  it("shows converted before orientation booked", () => {
    expect(LEAD_STATUSES.indexOf("converted")).toBeLessThan(LEAD_STATUSES.indexOf("orientation_booked"));
  });
});
