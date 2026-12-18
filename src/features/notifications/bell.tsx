"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const POLL_MS = 60_000;

/** Header bell. Starts from the server count, then refreshes on focus, navigation and every minute. */
export function NotificationBell({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState(initialCount);
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function refresh() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/notifications/unread", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const body = (await response.json()) as { count?: unknown };
        if (!cancelled && typeof body.count === "number") setCount(body.count);
      } catch {
        // Offline or navigating away: keep the last known count.
      }
    }

    void refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [pathname]);

  const label = count > 0 ? `Notifications, ${count} unread` : "Notifications";
  return (
    <Link
      href="/notifications"
      aria-label={label}
      title={label}
      className="text-ink shadow-soft relative grid size-10 place-items-center rounded-full bg-white/85 ring-1 ring-white hover:bg-white"
    >
      <Bell className="size-4" aria-hidden />
      {count > 0 && (
        <span className="bg-danger absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-bold text-white ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
