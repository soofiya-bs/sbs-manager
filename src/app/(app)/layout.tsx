import { CalendarDays, KeyRound, LogOut, Search } from "lucide-react";
import Link from "next/link";
import { ROLE_LABELS } from "@/lib/auth/role-labels";

import { navigationFor } from "@/components/layout/navigation";
import { NotificationBell } from "@/features/notifications/bell";
import { unreadNotificationCount } from "@/features/notifications/queries";
import { MobileNav, SidebarNav } from "@/components/layout/sidebar";
import { LinkButton } from "@/components/ui/button";
import { Avatar } from "@/components/ui/primitives";
import { requireUser } from "@/lib/auth/dal";

import { signOut } from "../(auth)/actions";

function todayLabel() {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

function Logo() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="bg-navy-900 grid size-9 place-items-center rounded-xl text-sm font-bold text-white">S</span>
      <span className="text-ink text-lg font-semibold tracking-tight">SBS Manager</span>
    </Link>
  );
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const unread = await unreadNotificationCount();
  const groups = navigationFor(user);
  const isAdmin = user.role === "admin";

  return (
    <div className="flex min-h-screen">
      <aside className="no-print sticky top-0 hidden h-screen w-72 shrink-0 flex-col px-5 py-6 lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <p className="text-ink mt-9 mb-4 px-2 text-lg font-semibold">Menu</p>
        <div className="-mx-1 min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto px-1 pb-4">
          <SidebarNav groups={groups} />
        </div>

        <div className="rounded-card shadow-soft mt-4 bg-white/85 p-3 ring-1 ring-white backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <Avatar name={user.fullName} />
            <div className="min-w-0 flex-1">
              <p className="text-ink truncate text-sm font-semibold">{user.fullName}</p>
              <p className="text-muted truncate text-xs">{user.email}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="bg-brand-100/70 text-brand-800 rounded-full px-2.5 py-1 text-xs font-medium">
              {ROLE_LABELS[user.role]}
            </span>
            <div className="flex gap-1.5">
              <Link
                href="/account/password"
                aria-label="Change password"
                title="Change password"
                className="text-ink ring-line hover:bg-brand-50 grid size-8 place-items-center rounded-full bg-white ring-1 ring-inset"
              >
                <KeyRound className="size-4" aria-hidden />
              </Link>
              <form action={signOut}>
                <button
                  type="submit"
                  aria-label="Sign out"
                  title="Sign out"
                  className="text-ink ring-line hover:bg-brand-50 grid size-8 place-items-center rounded-full bg-white ring-1 ring-inset"
                >
                  <LogOut className="size-4" aria-hidden />
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex items-center gap-3 px-4 pt-5 pb-3 md:px-8">
          <div className="lg:hidden">
            <Logo />
          </div>
          {isAdmin && (
            <form action="/students" role="search" className="hidden max-w-md flex-1 sm:block">
              <label className="shadow-soft flex h-11 items-center gap-2 rounded-full bg-white/85 px-4 ring-1 ring-white">
                <Search className="text-muted size-4" aria-hidden />
                <span className="sr-only">Search students</span>
                <input
                  name="q"
                  placeholder="Search students by name or email"
                  className="placeholder:text-muted w-full bg-transparent text-sm outline-none"
                />
              </label>
            </form>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-ink shadow-soft hidden h-10 items-center gap-2 rounded-full bg-white/85 px-4 text-sm ring-1 ring-white md:inline-flex">
              <CalendarDays className="text-muted size-4" aria-hidden />
              {todayLabel()}
            </span>
            <NotificationBell initialCount={unread} />
            {isAdmin && (
              <LinkButton href="/students/new" className="hidden sm:inline-flex">
                New student
              </LinkButton>
            )}
            <form action={signOut} className="lg:hidden">
              <button
                type="submit"
                aria-label="Sign out"
                className="text-ink grid size-10 place-items-center rounded-full bg-white/85 ring-1 ring-white"
              >
                <LogOut className="size-4" aria-hidden />
              </button>
            </form>
          </div>
        </header>
        <div className="no-print lg:hidden">
          <MobileNav groups={groups} />
        </div>
        <main className="w-full max-w-[1400px] flex-1 px-4 pt-4 pb-10 md:px-8">{children}</main>
      </div>
    </div>
  );
}
