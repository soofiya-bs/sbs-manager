import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, Notice, PageHeader, StatusBadge } from "@/components/ui/primitives";
import { updateLead } from "@/features/leads/actions";
import { LeadForm } from "@/features/leads/lead-form";
import { listActiveTracks } from "@/features/tracks/queries";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Lead" };

export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: lead }, tracks, { data: student }] = await Promise.all([
    supabase.from("leads").select("*").eq("id", id).maybeSingle(),
    listActiveTracks(),
    supabase.from("students").select("id, full_name").eq("lead_id", id).maybeSingle(),
  ]);
  if (!lead) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={
          <Link href="/leads" className="hover:underline">
            Leads
          </Link>
        }
        title={lead.full_name}
        actions={
          <>
            <StatusBadge status={lead.status} />
            {!student && (
              <LinkButton href={`/students/new?lead=${lead.id}`} size="sm">
                Convert to student
              </LinkButton>
            )}
          </>
        }
      />
      {student && (
        <div className="mb-4">
          <Notice tone="green">
            Converted to student{" "}
            <Link href={`/students/${student.id}`} className="font-medium underline">
              {student.full_name}
            </Link>
            .
          </Notice>
        </div>
      )}
      <Card>
        <CardBody>
          <LeadForm action={updateLead.bind(null, lead.id)} lead={lead} tracks={tracks} submitLabel="Save lead" />
        </CardBody>
      </Card>
    </div>
  );
}
