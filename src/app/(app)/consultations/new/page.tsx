import type { Metadata } from "next";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { createConsultation } from "@/features/appointments/actions";
import { ConsultationForm } from "@/features/appointments/consultation-form";
import { listClientOptions, listEmployeeOptions, listProjectOptions } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Book consultation" };

export default async function NewConsultationPage({ searchParams }: PageProps<"/consultations/new">) {
  const user = await requireRole("admin", "employee");
  const { client } = await searchParams;
  const [clients, projects, hosts] = await Promise.all([
    listClientOptions(),
    listProjectOptions(),
    user.role === "admin" ? listEmployeeOptions() : Promise.resolve(undefined),
  ]);
  const defaultClientId = typeof client === "string" && clients.some((c) => c.id === client) ? client : undefined;
  return (
    <div className="max-w-3xl">
      <PageHeader title="Book a consultation" description="A call or meeting with a client or a prospect." />
      <Card>
        <CardBody className="pt-6">
          <ConsultationForm
            action={createConsultation}
            clients={clients}
            projects={projects}
            hosts={hosts}
            defaultClientId={defaultClientId}
            submitLabel="Book consultation"
          />
        </CardBody>
      </Card>
    </div>
  );
}
