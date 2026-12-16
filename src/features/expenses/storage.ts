import "server-only";

import { randomUUID } from "node:crypto";

import type { ReceiptUpload } from "@/lib/receipt-file";
import type { ServerSupabase } from "@/lib/supabase/server";

export const RECEIPT_BUCKET = "expense-receipts";

/** Stores a validated receipt in the uploader's own folder (enforced by Storage RLS). */
export async function storeReceipt(supabase: ServerSupabase, ownerId: string, receipt: ReceiptUpload) {
  const path = `${ownerId}/${randomUUID()}.${receipt.kind.ext}`;
  const { error } = await supabase.storage.from(RECEIPT_BUCKET).upload(path, receipt.bytes, {
    contentType: receipt.kind.mime,
    upsert: false,
  });
  if (error) {
    console.error("[receipts] upload failed", error.message);
    return null;
  }
  return path;
}

/** Best-effort removal; an orphaned file is harmless and only visible to its owner and admins. */
export async function removeReceipt(supabase: ServerSupabase, path: string | null | undefined) {
  if (!path) return;
  const { error } = await supabase.storage.from(RECEIPT_BUCKET).remove([path]);
  if (error) console.error("[receipts] remove failed", error.message);
}
