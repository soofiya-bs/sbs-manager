import type { Database } from "@/lib/supabase/database.types";

export type ReviewerSlot = Database["public"]["Enums"]["reviewer_slot"];

/** Review time slots in IST, in display order. */
export const REVIEWER_SLOTS: { value: ReviewerSlot; label: string }[] = [
  { value: "early_morning", label: "05:00 AM – 07:00 AM" },
  { value: "daytime", label: "09:00 AM – 05:00 PM" },
  { value: "evening", label: "05:00 PM – 08:00 PM" },
  { value: "night", label: "08:00 PM – 12:00 AM" },
];

const order = new Map(REVIEWER_SLOTS.map((s, i) => [s.value, i]));

/** Human labels for stored slots, always in day order. */
export function slotLabels(slots: readonly ReviewerSlot[]): string[] {
  return [...slots]
    .sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0))
    .map((s) => REVIEWER_SLOTS.find((x) => x.value === s)?.label ?? s);
}
