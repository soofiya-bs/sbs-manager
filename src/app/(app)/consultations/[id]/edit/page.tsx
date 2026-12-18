import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { updateConsultation } from "@/features/appointments/actions";
import { ConsultationForm } from "@/features/appointments/consultation-form";
import { listClientOptions, listEmployeeOptions, listProjectOptions } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit consultation" };

export default async function EditConsultationPage({ params }: PageProps<"/consultations/[id]/edit">) {
  const user = await requireRole("admin", "employee");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: consultation }, clients, projects, hosts] = await Promise.all([
    supabase.from("consultations").select("*").eq("id", id).maybeSingle(),
    listClientOptions(),
    listProjectOptions(),
    user.role === "admin" ? listEmployeeOptions() : Promise.resolve(undefined),
  ]);
  if (!consultation) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Consultation" title={`Edit: ${consultation.topic}`} />
      <Card>
        <CardBody className="pt-6">
          <ConsultationForm
            action={updateConsultation.bind(null, id)}
            clients={clients}
            projects={projects}
            hosts={hosts}
            consultation={consultation}
            submitLabel="Save consultation"
          />
        </CardBody>
      </Card>
    </div>
  );
}
