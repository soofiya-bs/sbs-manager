import type { Metadata } from "next";

import { Card, CardBody, Notice, PageHeader } from "@/components/ui/primitives";
import { updateMyProfile } from "@/features/students/actions";
import { MyProfileForm } from "@/features/students/student-form";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My profile" };

export default async function MyProfilePage() {
  const user = await requireRole("student");
  const supabase = await createClient();
  // RLS: a student can read only their own record.
  const { data: student, error } = await supabase
    .from("students")
    .select(
      "full_name, email, phone, city, is_fresher, education, past_experience, current_activity, goal, skills, github_url, linkedin_url, portfolio_url, assessed_level, profile_completed_at",
    )
    .eq("profile_id", user.id)
    .maybeSingle();
  if (error) throw error;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="My profile"
        description={`Signed in as ${user.email}. Your mentors and reviewers read this to understand where you are and where you want to go.`}
      />
      {!student ? (
        <Notice tone="amber">We could not find your student record. Please contact SBS.</Notice>
      ) : (
        <>
          {!student.profile_completed_at && (
            <div className="mb-6">
              <Notice>
                Welcome to SBS! Please tell us about yourself before your orientation. Fields marked * are required.
              </Notice>
            </div>
          )}
          <Card>
            <CardBody className="pt-6">
              <MyProfileForm
                action={updateMyProfile}
                student={student}
                fresherLocked={student.assessed_level !== null && student.is_fresher !== null}
              />
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
