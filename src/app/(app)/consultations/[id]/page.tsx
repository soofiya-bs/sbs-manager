import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionButton } from "@/components/ui/action-button";
import { LinkButton } from "@/components/ui/button";
import {
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  Notice,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { deleteConsultation, setConsultationStatus } from "@/features/appointments/actions";
import { MODE_LABELS } from "@/features/appointments/schemas";
import { requireRole } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Consultation" };

export default async function ConsultationPage({ params, searchParams }: PageProps<"/consultations/[id]">) {
  const user = await requireRole("admin", "employee");
  const isAdmin = user.role === "admin";
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { saved } = await searchParams;

  const supabase = await createClient();
  const { data: c } = await supabase
    .from("consultations")
    .select("*, clients(id, name, company), projects(id, name), host:profiles!consultations_host_id_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!c) notFound();

  const withWhom = c.clients ? (c.clients.company ?? c.clients.name) : (c.contact_name ?? "Prospect");
  const canChange = isAdmin || c.host_id === user.id;

  return (
    <>
      <PageHeader
        eyebrow={`Consultation with ${withWhom}`}
        title={c.topic}
        description={`${formatDateTime(c.scheduled_at)} · ${c.duration_minutes} min · ${MODE_LABELS[c.mode]}`}
        actions={
          canChange && (
            <>
              <LinkButton href={`/consultations/${id}/edit`} variant="secondary">
                Edit
              </LinkButton>
              <ActionButton
                action={deleteConsultation.bind(null, id)}
                confirm="Delete this consultation?"
                variant="danger"
                size="md"
              >
                Delete
              </ActionButton>
            </>
          )
        }
      />
      {saved === "1" && <Notice tone="green">Consultation saved.</Notice>}

      <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader title="Details" />
          <CardBody>
            <DescriptionList
              items={[
                {
                  label: "With",
                  value:
                    isAdmin && c.clients ? (
                      <Link href={`/clients/${c.clients.id}`} className="text-brand-700 hover:underline">
                        {withWhom}
                      </Link>
                    ) : (
                      `${withWhom}${c.clients ? "" : " (prospect)"}`
                    ),
                },
                { label: "Contact person", value: c.clients ? c.contact_name : null },
                {
                  label: "Mobile number",
                  value: c.contact_phone ? (
                    <a
                      href={`tel:${c.contact_phone.replace(/[^+\d]/g, "")}`}
                      className="text-brand-700 hover:underline"
                    >
                      {c.contact_phone}
                    </a>
                  ) : null,
                },
                {
                  label: "Email",
                  value: c.contact_email ? (
                    <a href={`mailto:${c.contact_email}`} className="text-brand-700 hover:underline">
                      {c.contact_email}
                    </a>
                  ) : null,
                },
                {
                  label: "Project",
                  value: c.projects ? (
                    <Link href={`/projects/${c.projects.id}`} className="text-brand-700 hover:underline">
                      {c.projects.name}
                    </Link>
                  ) : null,
                },
                { label: "Host", value: c.host?.full_name },
                { label: "When", value: `${formatDateTime(c.scheduled_at)} (${c.duration_minutes} min)` },
                { label: "How", value: MODE_LABELS[c.mode] },
                {
                  label: "Meeting link",
                  value: c.meeting_link ? (
                    <a
                      href={c.meeting_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-700 inline-flex items-center gap-1 hover:underline"
                    >
                      Join meeting <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  ) : null,
                },
                { label: "Where", value: c.location },
                { label: "Notes", value: c.notes },
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Status" />
          <CardBody className="space-y-4">
            <StatusBadge status={c.status} />
            {canChange && c.status === "scheduled" && (
              <div className="flex flex-wrap gap-2">
                <ActionButton action={setConsultationStatus.bind(null, id, "completed")}>Mark completed</ActionButton>
                <ActionButton action={setConsultationStatus.bind(null, id, "no_show")}>No show</ActionButton>
                <ActionButton
                  action={setConsultationStatus.bind(null, id, "cancelled")}
                  confirm="Cancel this consultation?"
                >
                  Cancel
                </ActionButton>
              </div>
            )}
            {canChange && c.status !== "scheduled" && (
              <ActionButton action={setConsultationStatus.bind(null, id, "scheduled")}>
                Move back to upcoming
              </ActionButton>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
