import type { Metadata } from "next";

import { ActionButton } from "@/components/ui/action-button";
import { Card, CardBody, EmptyState, PageHeader } from "@/components/ui/primitives";
import { markAllNotificationsRead, openNotification } from "@/features/notifications/actions";
import { listNotifications } from "@/features/notifications/queries";
import { requireUser } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requireUser();
  const notifications = await listNotifications(50);
  const unread = notifications.filter((n) => !n.read_at).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unread > 0 ? `${unread} unread · the same updates are emailed to you` : "You're all caught up."}
        actions={unread > 0 ? <ActionButton action={markAllNotificationsRead}>Mark all read</ActionButton> : null}
      />
      <Card>
        <CardBody className="pt-6">
          {notifications.length === 0 ? (
            <EmptyState
              title="No notifications yet"
              description="Reviews, payments, feedback and approvals will show up here."
            />
          ) : (
            <ul className="divide-line -my-2 divide-y">
              {notifications.map((n) => (
                <li key={n.id}>
                  <form action={openNotification.bind(null, n.id)}>
                    <button
                      type="submit"
                      className="hover:bg-brand-50/60 -mx-3 flex w-[calc(100%+1.5rem)] items-start gap-3 rounded-2xl px-3 py-3 text-left"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "mt-1.5 size-2.5 shrink-0 rounded-full",
                          n.read_at ? "bg-transparent" : "bg-brand-600",
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className={cn("text-ink block text-sm", !n.read_at && "font-semibold")}>
                          {n.title}
                          {!n.read_at && <span className="sr-only"> (unread)</span>}
                        </span>
                        {n.body && <span className="text-muted mt-0.5 block text-sm break-words">{n.body}</span>}
                      </span>
                      <time dateTime={n.created_at} className="text-muted shrink-0 text-xs whitespace-nowrap">
                        {formatDateTime(n.created_at)}
                      </time>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </>
  );
}
