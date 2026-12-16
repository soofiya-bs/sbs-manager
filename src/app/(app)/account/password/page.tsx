import type { Metadata } from "next";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { requireUser } from "@/lib/auth/dal";

import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Set password" };

export default async function PasswordPage() {
  const user = await requireUser();
  return (
    <div className="max-w-lg">
      <PageHeader title="Set your password" description={`Signed in as ${user.email}`} />
      <Card>
        <CardBody>
          <PasswordForm />
        </CardBody>
      </Card>
    </div>
  );
}
