import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { createReviewer } from "@/features/reviewers/actions";
import { NewReviewerForm } from "@/features/reviewers/forms";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Add reviewer" };

export default async function NewReviewerPage() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("app_settings")
    .select("default_reviewer_rate_paise")
    .eq("id", 1)
    .single();

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow={
          <Link href="/reviewers" className="hover:underline">
            Reviewers
          </Link>
        }
        title="Add a reviewer"
        description="Their background helps you match them to students. They get an email invitation to sign in."
      />
      <Card>
        <CardBody className="pt-6">
          <NewReviewerForm action={createReviewer} defaultRatePaise={settings?.default_reviewer_rate_paise ?? 40000} />
        </CardBody>
      </Card>
    </div>
  );
}
