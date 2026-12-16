import type { Metadata } from "next";

import { Pagination } from "@/components/ui/pagination";
import { Card, CardBody, CardHeader, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { updateUserAccess } from "@/features/users/actions";
import { InviteForm, UserAccessForm } from "@/features/users/forms";
import { requireRole } from "@/lib/auth/dal";
import { formatDate } from "@/lib/dates";
import { pageRange, parsePage, totalPages } from "@/lib/pagination";
import { createClient } from "@/lib/supabase/server";
import { Constants } from "@/lib/supabase/database.types";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: PageProps<"/settings/users">) {
  const me = await requireRole("admin");
  const params = await searchParams;
  const role = params.role;
  const page = parsePage(params.page);

  const supabase = await createClient();
  const {
    data: users,
    count,
    error,
  } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id")
    .range(...pageRange(page));
  if (error) throw error;

  return (
    <>
      <PageHeader
        title="Users"
        description="Access is by invitation only. Disabled users cannot sign in or see data."
      />
      <div className="space-y-6">
        <Card>
          <CardHeader
            title="Invite a team member"
            description="They receive an email to set a password. Students are invited from their student record."
          />
          <CardBody>
            <InviteForm defaultRole={typeof role === "string" ? role : undefined} />
          </CardBody>
        </Card>
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Joined</Th>
                <Th>Access</Th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <Td>
                    <p className="font-medium">{u.full_name}</p>
                    <p className="text-muted text-xs">{u.email}</p>
                  </Td>
                  <Td>{formatDate(u.created_at)}</Td>
                  <Td>
                    {u.id === me.id ? (
                      <span className="text-muted text-sm">Admin (you)</span>
                    ) : (
                      <UserAccessForm
                        action={updateUserAccess.bind(null, u.id)}
                        role={u.role}
                        isActive={u.is_active}
                        roles={Constants.public.Enums.app_role}
                      />
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <Pagination basePath="/settings/users" page={page} totalPages={totalPages(count)} />
      </div>
    </>
  );
}
