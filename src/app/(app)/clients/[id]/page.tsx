import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LinkButton } from "@/components/ui/button";
import {
  Card,
  CardBody,
  CardHeader,
  DescriptionList,
  EmptyState,
  PageHeader,
  StatusBadge,
} from "@/components/ui/primitives";
import { SERVICE_LABELS } from "@/features/projects/labels";
import { requireRole } from "@/lib/auth/dal";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { safeHref } from "@/lib/utils";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: PageProps<"/clients/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select(
      "*, projects(id, name, service, status, due_on), client_visits(id, visited_on, purpose, location, profiles!client_visits_employee_id_fkey(full_name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!client) notFound();
  const visits = [...client.client_visits].sort((a, b) => b.visited_on.localeCompare(a.visited_on));
  const mail = client.email ? safeHref(`mailto:${client.email}`) : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Client"
        title={client.company ?? client.name}
        description={client.company ? client.name : undefined}
        actions={
          <>
            <LinkButton href={`/clients/${id}/edit`} variant="secondary">
              Edit
            </LinkButton>
            <LinkButton href={`/visits/new?client=${id}`} variant="secondary">
              Record visit
            </LinkButton>
            <LinkButton href={`/projects/new?client=${id}`}>New project</LinkButton>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Projects" />
            {client.projects.length === 0 ? (
              <EmptyState title="No projects yet" />
            ) : (
              <ul className="divide-line divide-y px-6 pb-4">
                {client.projects.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <Link href={`/projects/${p.id}`} className="text-brand-700 font-medium hover:underline">
                        {p.name}
                      </Link>
                      <p className="text-muted text-xs">
                        {SERVICE_LABELS[p.service]}
                        {p.due_on && ` · due ${formatDate(p.due_on)}`}
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Visits" />
            {visits.length === 0 ? (
              <EmptyState title="No visits recorded" />
            ) : (
              <ul className="divide-line divide-y px-6 pb-4">
                {visits.map((v) => (
                  <li key={v.id} className="py-3">
                    <Link href={`/visits/${v.id}`} className="text-brand-700 font-medium hover:underline">
                      {v.purpose}
                    </Link>
                    <p className="text-muted text-xs">
                      {formatDate(v.visited_on)} · {v.location} · {v.profiles?.full_name ?? "—"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card>
          <CardHeader title="Contact" />
          <CardBody>
            <DescriptionList
              items={[
                { label: "Name", value: client.name },
                {
                  label: "Email",
                  value: mail ? (
                    <a href={mail} className="text-brand-700 hover:underline">
                      {client.email}
                    </a>
                  ) : null,
                },
                { label: "Phone", value: client.phone },
                { label: "City", value: client.city },
                { label: "Notes", value: client.notes },
              ]}
            />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
