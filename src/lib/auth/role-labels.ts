import type { Enums } from "@/lib/supabase/database.types";

/** How each role is named in the interface. The admin role is the CEO's. */
export const ROLE_LABELS: Record<Enums<"app_role">, string> = {
  admin: "CEO",
  reviewer: "Reviewer",
  employee: "Employee",
  student: "Student",
};
