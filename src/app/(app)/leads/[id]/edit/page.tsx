import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { updateLead } from "@/features/leads/actions";
import { LeadForm } from "@/features/leads/lead-form";
import { listActiveTracks } from "@/features/tracks/queries";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit lead" };

export default async function EditLeadPage({ params }: PageProps<"/leads/[id]/edit">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: lead }, tracks] = await Promise.all([
    supabase.from("leads").select("*").eq("id", id).maybeSingle(),
    listActiveTracks(),
  ]);
  if (!lead) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={
          <Link href={`/leads/${lead.id}`} className="hover:underline">
            {lead.full_name}
          </Link>
        }
        title="Edit lead"
      />
      <Card>
        <CardBody>
          <LeadForm action={updateLead.bind(null, lead.id)} lead={lead} tracks={tracks} submitLabel="Save lead" />
        </CardBody>
      </Card>
    </div>
  );
}
