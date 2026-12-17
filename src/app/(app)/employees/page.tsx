import type { Metadata } from "next";
import Link from "next/link";

import { LinkButton } from "@/components/ui/button";
import { Avatar, Badge, Card, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { EMPLOYMENT_LABELS, PAY_TYPE_LABELS } from "@/features/projects/labels";
import { requireRole } from "@/lib/auth/dal";
import { formatDuration } from "@/lib/duration";
import { todayIst } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Employees" };

export default async function EmployeesPage() {
  await requireRole("admin");
  const today = todayIst();
  const monthStart = `${today.slice(0, 7)}-01`;

  const supabase = await createClient();
  const [{ data: people, error }, { data: logs }, { data: onLeave }, { data: tasks }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, is_active, employees(employment_type, designation, pay_type, pay_rate_paise)")
      .eq("role", "employee")
      .order("is_active", { ascending: false })
      .order("full_name")
      .limit(1000),
    supabase.from("work_logs").select("employee_id, minutes").gte("work_date", monthStart).limit(50000),
    supabase
      .from("leave_requests")
      .select("employee_id")
      .eq("status", "approved")
      .lte("start_on", today)
      .gte("end_on", today),
    supabase.from("tasks").select("assignee_id").neq("status", "done").not("assignee_id", "is", null).limit(50000),
  ]);
  if (error) throw error;

  const minutes = new Map<string, number>();
  for (const l of logs ?? []) minutes.set(l.employee_id, (minutes.get(l.employee_id) ?? 0) + l.minutes);
  const openTasks = new Map<string, number>();
  for (const t of tasks ?? []) if (t.assignee_id) openTasks.set(t.assignee_id, (openTasks.get(t.assignee_id) ?? 0) + 1);
  const away = new Set((onLeave ?? []).map((l) => l.employee_id));

  return (
    <>
      <PageHeader
        title="Employees"
        description="Freelancers, part-time and full-time team members."
        actions={
          <>
            <LinkButton href="/leave" variant="secondary">
              Leave
            </LinkButton>
            <LinkButton href="/settings/users">Invite employee</LinkButton>
          </>
        }
      />
      <Card>
        {people.length === 0 ? (
          <EmptyState
            title="No employees yet"
            description="Invite someone with the Employee role from Settings → Users, then add their details here."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Engagement</Th>
                <Th>Pay</Th>
                <Th className="text-right">Hours this month</Th>
                <Th className="text-right">Open tasks</Th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => {
                const e = p.employees;
                return (
                  <tr key={p.id} className="hover:bg-brand-50/50">
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar name={p.full_name} size="sm" />
                        <div>
                          <Link href={`/employees/${p.id}`} className="text-brand-700 font-medium hover:underline">
                            {p.full_name}
                          </Link>
                          <p className="text-muted text-xs">{e?.designation ?? p.email}</p>
                        </div>
                        {away.has(p.id) && <Badge tone="amber">On leave</Badge>}
                        {!p.is_active && <Badge>Inactive</Badge>}
                      </div>
                    </Td>
                    <Td>
                      {e ? EMPLOYMENT_LABELS[e.employment_type] : <span className="text-muted">Details not added</span>}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {e?.pay_type && e.pay_rate_paise
                        ? `${formatINR(e.pay_rate_paise)} ${PAY_TYPE_LABELS[e.pay_type]}`
                        : "—"}
                    </Td>
                    <Td className="text-right">{formatDuration(minutes.get(p.id))}</Td>
                    <Td className="text-right">{openTasks.get(p.id) ?? 0}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
