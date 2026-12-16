import { LogOut } from "lucide-react";

import { navigationFor } from "@/components/layout/navigation";
import { SidebarNav } from "@/components/layout/sidebar";
import { requireUser } from "@/lib/auth/dal";
import { humanize, initials } from "@/lib/utils";

import { signOut } from "../(auth)/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const items = navigationFor(user);

  return (
    <div className="flex min-h-screen">
      <aside className="no-print bg-brand-800 sticky top-0 hidden h-screen w-60 shrink-0 flex-col px-3 py-5 md:flex">
        <div className="mb-8 flex items-center gap-2 px-3">
          <span className="text-brand-800 grid size-8 place-items-center rounded-lg bg-white text-sm font-bold">S</span>
          <span className="text-base font-semibold text-white">SBS Manager</span>
        </div>
        <SidebarNav items={items} />
        <div className="mt-auto border-t border-white/15 pt-4">
          <div className="flex items-center gap-3 px-3">
            <span className="bg-brand-600 grid size-8 place-items-center rounded-full text-xs font-semibold text-white">
              {initials(user.fullName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user.fullName}</p>
              <p className="text-brand-200 text-xs">{humanize(user.role)}</p>
            </div>
          </div>
          <form action={signOut} className="mt-3 px-3">
            <button
              type="submit"
              className="text-brand-100 flex items-center gap-2 text-sm transition-colors hover:text-white"
            >
              <LogOut className="size-4" aria-hidden />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print border-line flex items-center justify-between border-b bg-white px-4 py-3 md:hidden">
          <span className="text-brand-800 font-semibold">SBS Manager</span>
          <form action={signOut}>
            <button type="submit" className="text-brand-700 text-sm">
              Sign out
            </button>
          </form>
        </header>
        <nav
          aria-label="Mobile"
          className="no-print border-line bg-brand-800 flex gap-1 overflow-x-auto border-b px-2 py-2 md:hidden"
        >
          <SidebarNav items={items} />
        </nav>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
