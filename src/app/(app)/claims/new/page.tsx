import type { Metadata } from "next";

import { Card, CardBody, Notice, PageHeader } from "@/components/ui/primitives";
import { createExpense } from "@/features/expenses/actions";
import { ExpenseForm } from "@/features/expenses/forms";
import { listExpenseCategories } from "@/features/expenses/queries";
import { visitExpenseDefaults } from "@/features/expenses/visit-defaults";
import { requireRole } from "@/lib/auth/dal";
import { todayIst } from "@/lib/dates";

export const metadata: Metadata = { title: "New claim" };

export default async function NewClaimPage({ searchParams }: PageProps<"/claims/new">) {
  const user = await requireRole("employee");
  const { visit } = await searchParams;
  const [categories, defaults] = await Promise.all([listExpenseCategories(), visitExpenseDefaults(visit, user.id)]);
  return (
    <div className="max-w-3xl">
      <PageHeader title="New expense claim" description="Get reimbursed for money you spent on SBS work." />
      <div className="mb-4">
        <Notice>Attach a clear photo or PDF of the bill. Claims are reviewed by an administrator.</Notice>
      </div>
      <Card>
        <CardBody className="pt-6">
          <ExpenseForm
            action={createExpense}
            categories={categories}
            today={todayIst()}
            defaults={defaults}
            receiptRequired
            submitLabel="Submit claim"
          />
        </CardBody>
      </Card>
    </div>
  );
}
