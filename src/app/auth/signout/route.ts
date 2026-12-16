import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Clears the session for accounts that still hold a valid token but are no
 * longer active (deactivated or deleted), then returns them to the login page.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const reason = request.nextUrl.searchParams.get("reason") === "inactive" ? "?error=inactive" : "";
  return NextResponse.redirect(new URL(`/login${reason}`, request.nextUrl.origin));
}
