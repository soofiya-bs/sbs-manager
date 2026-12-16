import type { Metadata } from "next";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { getAppSettings } from "@/features/settings/queries";
import { SettingsForm } from "@/features/settings/settings-form";
import { requireRole } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireRole("admin");
  const settings = await getAppSettings();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" description="Company details, payment collection and defaults." />
      <Card>
        <CardBody>
          <SettingsForm settings={settings} />
        </CardBody>
      </Card>
    </div>
  );
}
