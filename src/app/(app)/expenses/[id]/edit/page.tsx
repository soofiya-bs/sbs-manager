import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { updateExpense } from "@/features/expenses/actions";
import { ExpenseForm } from "@/features/expenses/forms";
import { listExpenseCategories } from "@/features/expenses/queries";
import { requireRole } from "@/lib/auth/dal";
import { todayIst } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit expense" };

export default async function EditExpensePage({ params }: PageProps<"/expenses/[id]/edit">) {
  const user = await requireRole("admin", "employee");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: expense }, categories] = await Promise.all([
    supabase.from("expenses").select("*").eq("id", id).maybeSingle(),
    listExpenseCategories(),
  ]);
  if (!expense) notFound();

  const editable =
    (expense.claimant_id === user.id && expense.status === "pending") ||
    (user.role === "admin" && expense.claimant_id === null);
  if (!editable) redirect(`/expenses/${id}`);

  return (
    <div className="max-w-3xl">
      <PageHeader title="Edit expense" eyebrow={expense.title} />
      <Card>
        <CardBody className="pt-6">
          <ExpenseForm
            action={updateExpense.bind(null, id)}
            categories={categories}
            expense={expense}
            today={todayIst()}
            receiptRequired={expense.claimant_id !== null}
            submitLabel="Save changes"
          />
        </CardBody>
      </Card>
    </div>
  );
}
