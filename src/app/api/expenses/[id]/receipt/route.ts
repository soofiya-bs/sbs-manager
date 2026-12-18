import { NextResponse, type NextRequest } from "next/server";

import { RECEIPT_BUCKET } from "@/features/expenses/storage";
import { getCurrentUser } from "@/lib/auth/dal";
import { invoiceFilename, receiptMimeFromPath } from "@/lib/receipt-file";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

/**
 * Serves an expense's receipt file. Authorization is enforced twice by RLS:
 * the expense row (admins, or the claimant) and the Storage object itself.
 * Files are served from our own origin with a locked-down sandbox so even a
 * malformed upload can never run script in the app's context.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/expenses/[id]/receipt">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!uuid.safeParse(id).success) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const supabase = await createClient();
  const { data: expense } = await supabase
    .from("expenses")
    .select("receipt_path, title, spent_on")
    .eq("id", id)
    .maybeSingle();
  const path = expense?.receipt_path;
  const mime = path ? receiptMimeFromPath(path) : null;
  if (!path || !mime) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: file, error } = await supabase.storage.from(RECEIPT_BUCKET).download(path);
  if (error || !file) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const download = request.nextUrl.searchParams.get("download") === "1";
  const filename = invoiceFilename(expense.title, expense.spent_on, id, path.split(".").pop() ?? "bin");
  return new NextResponse(file.stream(), {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // No script may run in a served file. Images are also sandboxed; Chrome's PDF
      // viewer refuses sandboxed documents, so PDFs get the same policy without it.
      "Content-Security-Policy": mime.startsWith("image/")
        ? "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'; sandbox"
        : "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'self'",
    },
  });
}
