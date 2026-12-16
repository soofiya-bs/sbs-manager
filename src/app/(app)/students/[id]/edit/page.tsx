import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { updateStudent } from "@/features/students/actions";
import { StudentForm } from "@/features/students/student-form";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit student" };

export default async function EditStudentPage({ params }: PageProps<"/students/[id]/edit">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("*").eq("id", id).maybeSingle();
  if (!student) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={
          <Link href={`/students/${id}`} className="hover:underline">
            {student.full_name}
          </Link>
        }
        title="Edit profile"
      />
      <Card>
        <CardBody>
          <StudentForm action={updateStudent.bind(null, id)} student={student} mode="edit" />
        </CardBody>
      </Card>
    </div>
  );
}
