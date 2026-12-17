import type { Metadata } from "next";

import { Card, CardBody, PageHeader } from "@/components/ui/primitives";
import { createExpense } from "@/features/expenses/actions";
import { ExpenseForm } from "@/features/expenses/forms";
import { listExpenseCategories } from "@/features/expenses/queries";
import { visitExpenseDefaults } from "@/features/expenses/visit-defaults";
import { requireRole } from "@/lib/auth/dal";
import { todayIst } from "@/lib/dates";

export const metadata: Metadata = { title: "Record expense" };

export default async function NewExpensePage({ searchParams }: PageProps<"/expenses/new">) {
  const user = await requireRole("admin");
  const { visit } = await searchParams;
  const [categories, defaults] = await Promise.all([listExpenseCategories(), visitExpenseDefaults(visit, user.id)]);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Record expense" description="Money the company has already spent." />
      <Card>
        <CardBody className="pt-6">
          <ExpenseForm
            action={createExpense}
            categories={categories}
            today={todayIst()}
            defaults={defaults}
            receiptRequired={false}
            submitLabel="Record expense"
          />
        </CardBody>
      </Card>
    </div>
  );
}
