import type { Metadata } from "next";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { createClientRecord } from "@/features/projects/actions";
import { ClientForm } from "@/features/projects/forms";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Add client" };

export default async function NewClientPage() {
  await requireRole("admin");
  return (
    <div className="max-w-3xl">
      <PageHeader title="Add client" />
      <Card>
        <CardBody className="pt-6">
          <ClientForm action={createClientRecord} submitLabel="Add client" />
        </CardBody>
      </Card>
    </div>
  );
}
