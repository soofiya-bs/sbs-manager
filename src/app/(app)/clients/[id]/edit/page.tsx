import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { updateClientRecord } from "@/features/projects/actions";
import { ClientForm } from "@/features/projects/forms";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit client" };

export default async function EditClientPage({ params }: PageProps<"/clients/[id]/edit">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Edit client" eyebrow={client.company ?? client.name} />
      <Card>
        <CardBody className="pt-6">
          <ClientForm action={updateClientRecord.bind(null, id)} client={client} submitLabel="Save client" />
        </CardBody>
      </Card>
    </div>
  );
}
