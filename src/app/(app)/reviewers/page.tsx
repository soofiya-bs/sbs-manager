import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton } from "@/components/ui/action-button";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { addSelfAsReviewer } from "@/features/reviewers/actions";
import { slotLabels } from "@/features/reviewers/slots";
import { requireRole } from "@/lib/auth/dal";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reviewers" };

export default async function ReviewersPage() {
  const user = await requireRole("admin");
  const supabase = await createClient();
  const [{ data: reviewers, error }, { data: balances }] = await Promise.all([
    supabase.from("reviewers").select("*, profiles(full_name, email, is_active)").order("created_at"),
    supabase.rpc("reviewer_balances"),
  ]);
  if (error) throw error;

  const balanceOf = new Map((balances ?? []).map((b) => [b.reviewer_id, b]));
  const isSelfReviewer = reviewers.some((r) => r.profile_id === user.id);

  return (
    <>
      <PageHeader
        title="Reviewers"
        description="External reviewers earn their hourly rate for every completed review."
        actions={
          <>
            {!isSelfReviewer && (
              <ActionButton action={addSelfAsReviewer} variant="secondary">
                Add me as a reviewer
              </ActionButton>
            )}
            <LinkButton href="/reviewers/new">Add reviewer</LinkButton>
          </>
        }
      />
      <Card>
        {reviewers.length === 0 ? (
          <EmptyState
            title="No reviewers yet"
            description="Add an outside reviewer with their background, or add yourself to take reviews."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Reviewer</Th>
                <Th>Type</Th>
                <Th>Available (IST)</Th>
                <Th>Rate</Th>
                <Th className="text-right">Unpaid</Th>
                <Th className="text-right">Paid to date</Th>
              </tr>
            </thead>
            <tbody>
              {reviewers.map((r) => {
                const b = balanceOf.get(r.profile_id);
                return (
                  <tr key={r.profile_id} className="hover:bg-brand-50/50">
                    <Td>
                      <Link href={`/reviewers/${r.profile_id}`} className="text-brand-700 font-medium hover:underline">
                        {r.profiles?.full_name}
                      </Link>
                      <p className="text-muted text-xs">
                        {[r.qualification, r.experience_years != null ? `${r.experience_years} yrs` : null]
                          .filter(Boolean)
                          .join(" · ") ||
                          r.expertise.join(", ") ||
                          r.profiles?.email}
                      </p>
                    </Td>
                    <Td>
                      <div className="flex gap-1">
                        <Badge tone={r.is_external ? "blue" : "slate"}>{r.is_external ? "External" : "Internal"}</Badge>
                        {!r.is_active && <Badge tone="red">Inactive</Badge>}
                      </div>
                    </Td>
                    <Td className="text-xs whitespace-nowrap">
                      {r.available_slots.length ? (
                        slotLabels(r.available_slots).map((label) => <div key={label}>{label}</div>)
                      ) : (
                        <span className="text-muted">Not set</span>
                      )}
                    </Td>
                    <Td>{r.is_external ? `${formatINR(r.hourly_rate_paise)}/hr` : "—"}</Td>
                    <Td className="text-right font-medium">
                      {formatINR(b?.unpaid_paise ?? 0)}
                      {b?.unpaid_count ? (
                        <span className="text-muted block text-xs font-normal">{b.unpaid_count} reviews</span>
                      ) : null}
                    </Td>
                    <Td className="text-right">{formatINR(b?.paid_paise ?? 0)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
