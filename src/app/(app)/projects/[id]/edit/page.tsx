import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { updateProject } from "@/features/projects/actions";
import { ProjectForm } from "@/features/projects/forms";
import { getProject, listClientOptions } from "@/features/projects/queries";
import { requireRole } from "@/lib/auth/dal";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProjectPage({ params }: PageProps<"/projects/[id]/edit">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const [project, clients] = await Promise.all([getProject(id), listClientOptions()]);
  if (!project) notFound();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Edit project" eyebrow={project.name} />
      <Card>
        <CardBody className="pt-6">
          <ProjectForm
            action={updateProject.bind(null, id)}
            project={project}
            clients={clients}
            submitLabel="Save project"
          />
        </CardBody>
      </Card>
    </div>
  );
}
