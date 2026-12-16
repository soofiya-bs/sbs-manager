import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { updateModule } from "@/features/mentorship/actions";
import { ModuleForm } from "@/features/mentorship/forms";
import { resourcesToText } from "@/features/mentorship/schemas";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit module" };

export default async function EditModulePage({ params }: PageProps<"/students/[id]/modules/[moduleId]">) {
  await requireRole("admin");
  const { id, moduleId } = await params;
  if (!uuid.safeParse(id).success || !uuid.safeParse(moduleId).success) notFound();

  const supabase = await createClient();
  const { data: mod } = await supabase
    .from("roadmap_modules")
    .select("*, enrollments!inner(student_id, students(full_name))")
    .eq("id", moduleId)
    .eq("enrollments.student_id", id)
    .maybeSingle();
  if (!mod) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={
          <Link href={`/students/${id}#roadmap`} className="hover:underline">
            {mod.enrollments.students?.full_name}
          </Link>
        }
        title={`Week ${mod.week_number}: ${mod.title}`}
      />
      <Card>
        <CardBody>
          <ModuleForm
            action={updateModule.bind(null, id, mod.id)}
            module={{ ...mod, resourcesText: resourcesToText(mod.resources) }}
            mode="edit"
          />
        </CardBody>
      </Card>
    </div>
  );
}
