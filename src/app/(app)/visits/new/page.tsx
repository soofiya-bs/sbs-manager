import type { Metadata } from "next";

import { Card, CardBody, Notice, PageHeader } from "@/components/ui/primitives";
import { createVisit } from "@/features/projects/actions";
import { VisitForm } from "@/features/projects/forms";
import { listClientOptions, listProjectOptions } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";
import { todayIst } from "@/lib/dates";

export const metadata: Metadata = { title: "Record visit" };

export default async function NewVisitPage({ searchParams }: PageProps<"/visits/new">) {
  await requireRole("admin", "employee");
  const { client, project } = await searchParams;
  const [clients, projects] = await Promise.all([listClientOptions(), listProjectOptions()]);
  const defaultClientId = typeof client === "string" && clients.some((c) => c.id === client) ? client : undefined;
  const defaultProjectId =
    defaultClientId &&
    typeof project === "string" &&
    projects.some((p) => p.id === project && p.clientId === defaultClientId)
      ? project
      : undefined;
  return (
    <div className="max-w-3xl">
      <PageHeader title="Record a client visit" description="Afterwards you can claim the travel cost against it." />
      {clients.length === 0 ? (
        <Notice>You can record visits to clients of your projects. You are not on any client project yet.</Notice>
      ) : (
        <Card>
          <CardBody className="pt-6">
            <VisitForm
              action={createVisit}
              clients={clients}
              projects={projects}
              today={todayIst()}
              defaultClientId={defaultClientId}
              defaultProjectId={defaultProjectId}
            />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
