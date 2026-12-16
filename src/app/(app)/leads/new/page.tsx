import type { Metadata } from "next";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { createLead } from "@/features/leads/actions";
import { LeadForm } from "@/features/leads/lead-form";
import { listActiveTracks } from "@/features/tracks/queries";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "New lead" };

export default async function NewLeadPage() {
  await requireRole("admin");
  const tracks = await listActiveTracks();
  return (
    <div className="max-w-3xl">
      <PageHeader title="New lead" />
      <Card>
        <CardBody>
          <LeadForm action={createLead} tracks={tracks} submitLabel="Create lead" />
        </CardBody>
      </Card>
    </div>
  );
}
