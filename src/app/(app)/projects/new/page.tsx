import type { Metadata } from "next";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { createProject } from "@/features/projects/actions";
import { ProjectForm } from "@/features/projects/forms";
import { listClientOptions } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage({ searchParams }: PageProps<"/projects/new">) {
  await requireRole("admin");
  const { client } = await searchParams;
  const clients = await listClientOptions();
  const defaultClientId = typeof client === "string" && clients.some((c) => c.id === client) ? client : undefined;
  return (
    <div className="max-w-3xl">
      <PageHeader title="New project" description="Add the team, milestones and billing after creating it." />
      <Card>
        <CardBody className="pt-6">
          <ProjectForm
            action={createProject}
            clients={clients}
            defaultClientId={defaultClientId}
            submitLabel="Create project"
          />
        </CardBody>
      </Card>
    </div>
  );
}
