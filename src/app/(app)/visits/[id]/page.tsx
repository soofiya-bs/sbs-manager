import { ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionButton } from "@/components/ui/action-button";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader, DescriptionList, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { deleteVisit } from "@/features/projects/actions";
import { requireRole } from "@/lib/auth/dal";
import { formatDate } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Client visit" };

export default async function VisitPage({ params }: PageProps<"/visits/[id]">) {
  const user = await requireRole("admin", "employee");
  const isAdmin = user.role === "admin";
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: visit } = await supabase
    .from("client_visits")
    .select(
      "*, clients(id, name, company), projects(id, name), profiles!client_visits_employee_id_fkey(full_name), expenses(id, title, amount_paise, status)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!visit) notFound();

  const clientName = visit.clients ? (visit.clients.company ?? visit.clients.name) : "Client";
  const own = visit.employee_id === user.id;
  const claimHref = isAdmin ? `/expenses/new?visit=${id}` : `/claims/new?visit=${id}`;

  return (
    <>
      <PageHeader
        eyebrow={`Visit to ${clientName}`}
        title={visit.purpose}
        description={`${formatDate(visit.visited_on)} · ${visit.location}`}
        actions={
          <>
            {own && (
              <LinkButton href={claimHref}>
                <ReceiptText className="size-4" aria-hidden />
                {isAdmin ? "Record travel expense" : "Claim travel"}
              </LinkButton>
            )}
            {(own || isAdmin) && (
              <ActionButton
                action={deleteVisit.bind(null, id)}
                confirm="Delete this visit? Linked expenses stay, without the link."
                variant="danger"
                size="md"
              >
                Delete
              </ActionButton>
            )}
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader title="Details" />
          <CardBody>
            <DescriptionList
              items={[
                {
                  label: "Client",
                  value:
                    isAdmin && visit.clients ? (
                      <Link href={`/clients/${visit.clients.id}`} className="text-brand-700 hover:underline">
                        {clientName}
                      </Link>
                    ) : (
                      clientName
                    ),
                },
                {
                  label: "Project",
                  value: visit.projects ? (
                    <Link href={`/projects/${visit.projects.id}`} className="text-brand-700 hover:underline">
                      {visit.projects.name}
                    </Link>
                  ) : null,
                },
                { label: "Visited by", value: visit.profiles?.full_name },
                { label: "Date", value: formatDate(visit.visited_on) },
                { label: "Where", value: visit.location },
                { label: "Outcome", value: visit.outcome },
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Travel expenses" />
          <CardBody>
            {visit.expenses.length === 0 ? (
              <p className="text-muted text-sm">None linked yet.</p>
            ) : (
              <ul className="space-y-3">
                {visit.expenses.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2">
                    <Link href={`/expenses/${e.id}`} className="text-brand-700 text-sm font-medium hover:underline">
                      {e.title}
                    </Link>
                    <span className="flex items-center gap-2 text-sm">
                      {formatINR(e.amount_paise)}
                      <StatusBadge status={e.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
