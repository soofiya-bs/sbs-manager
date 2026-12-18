import type { Metadata } from "next";

import { Notice, PageHeader } from "@/components/ui/primitives";
import { AdminDashboard } from "@/features/dashboard/admin-dashboard";
import { EmployeeDashboard } from "@/features/dashboard/employee-dashboard";
import { ReviewerDashboard } from "@/features/dashboard/reviewer-dashboard";
import { StudentDashboard } from "@/features/dashboard/student-dashboard";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const { denied, welcome } = await searchParams;
  const firstName = user.fullName.split(" ")[0];

  return (
    <>
      <PageHeader
        title={user.role === "admin" ? "Dashboard" : `Hello, ${firstName}`}
        description="Here is what needs your attention."
      />
      {welcome && user.role === "student" && (
        <div className="mb-6">
          <Notice tone="green">Thanks! Your profile is saved. You can update it any time from My profile.</Notice>
        </div>
      )}
      {denied && (
        <div className="mb-6">
          <Notice tone="amber">You do not have access to that page.</Notice>
        </div>
      )}
      {user.role === "admin" && <AdminDashboard user={user} />}
      {user.role === "reviewer" && <ReviewerDashboard user={user} />}
      {user.role === "student" && <StudentDashboard user={user} />}
      {user.role === "employee" && <EmployeeDashboard user={user} />}
    </>
  );
}
