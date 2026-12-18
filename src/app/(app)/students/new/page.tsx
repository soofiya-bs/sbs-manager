import type { Metadata } from "next";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { createStudent } from "@/features/students/actions";
import { NewStudentForm } from "@/features/students/student-form";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "New student" };

export default async function NewStudentPage({ searchParams }: PageProps<"/students/new">) {
  await requireRole("admin");
  const { lead: leadParam } = await searchParams;
  const leadId = typeof leadParam === "string" && uuid.safeParse(leadParam).success ? leadParam : undefined;

  let defaults: { full_name?: string; email?: string; phone?: string | null } | undefined;
  if (leadId) {
    const supabase = await createClient();
    const { data: lead } = await supabase
      .from("leads")
      .select("full_name, email, phone")
      .eq("id", leadId)
      .maybeSingle();
    if (lead) defaults = { full_name: lead.full_name, email: lead.email ?? undefined, phone: lead.phone };
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="New student"
        description="Add their contact details. The student fills in their background and goal from the portal; you and their reviewers add the assessment."
      />
      <Card>
        <CardBody>
          <NewStudentForm action={createStudent} student={defaults} leadId={defaults ? leadId : undefined} />
        </CardBody>
      </Card>
    </div>
  );
}
