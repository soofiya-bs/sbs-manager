import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LinkButton } from "@/components/ui/button";
import {
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { LEAD_STATUS_HINTS } from "@/features/leads/schemas";
import { requireRole } from "@/lib/auth/dal";
import { formatDate, formatDateTime, todayIst } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Lead" };

export default async function LeadPage({ params, searchParams }: PageProps<"/leads/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { saved } = await searchParams;

  const supabase = await createClient();
  const [{ data: lead }, { data: student }] = await Promise.all([
    supabase
      .from("leads")
      .select("*, tracks(name), creator:profiles!leads_created_by_fkey(full_name)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("students").select("id, full_name").eq("lead_id", id).maybeSingle(),
  ]);
  if (!lead) notFound();

  const followUpDue = !student && lead.next_follow_up_on !== null && lead.next_follow_up_on <= todayIst();

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow={
          <Link href="/leads" className="hover:underline">
            Leads
          </Link>
        }
        title={lead.full_name}
        description={lead.source ? `Came from ${lead.source}` : undefined}
        actions={
          <>
            <StatusBadge status={lead.status} />
            <LinkButton href={`/leads/${lead.id}/edit`} variant="secondary" size="sm">
              Edit lead
            </LinkButton>
            {!student && (
              <LinkButton href={`/students/new?lead=${lead.id}`} size="sm">
                Convert to student
              </LinkButton>
            )}
          </>
        }
      />

      <div className="mb-4 space-y-3 empty:hidden">
        {saved === "1" && <Notice tone="green">Lead saved.</Notice>}
        {student && (
          <Notice tone="green">
            Converted to student{" "}
            <Link href={`/students/${student.id}`} className="font-medium underline">
              {student.full_name}
            </Link>
            .
          </Notice>
        )}
        {followUpDue && <Notice tone="amber">Follow-up due {formatDate(lead.next_follow_up_on)}.</Notice>}
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Contact" />
          <CardBody>
            <DescriptionList
              items={[
                {
                  label: "Mobile number",
                  value: lead.phone ? (
                    <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="text-brand-700 hover:underline">
                      {lead.phone}
                    </a>
                  ) : null,
                },
                {
                  label: "Email",
                  value: lead.email ? (
                    <a href={`mailto:${lead.email}`} className="text-brand-700 hover:underline">
                      {lead.email}
                    </a>
                  ) : null,
                },
                { label: "Source", value: lead.source },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Status" />
          <CardBody>
            <DescriptionList
              items={[
                {
                  label: "Status",
                  value: (
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={lead.status} />
                      <span className="text-muted">{LEAD_STATUS_HINTS[lead.status]}</span>
                    </span>
                  ),
                },
                { label: "Interested in", value: lead.tracks?.name ?? "Not sure yet" },
                { label: "Next follow-up", value: lead.next_follow_up_on ? formatDate(lead.next_follow_up_on) : null },
                {
                  label: "Added",
                  value: `${formatDateTime(lead.created_at)}${lead.creator?.full_name ? ` by ${lead.creator.full_name}` : ""}`,
                },
                { label: "Last updated", value: formatDateTime(lead.updated_at) },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Details" />
        <CardBody>
          {lead.details ? (
            <p className="text-ink text-sm [overflow-wrap:anywhere] whitespace-pre-line">{lead.details}</p>
          ) : (
            <p className="text-muted text-sm">
              No details yet.{" "}
              <Link href={`/leads/${lead.id}/edit`} className="text-brand-700 hover:underline">
                Add some
              </Link>
              .
            </p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
