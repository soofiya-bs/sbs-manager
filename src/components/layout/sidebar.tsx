"use client";

import {
  Banknote,
  Building2,
  CalendarOff,
  ChartColumn,
  ClipboardCheck,
  Clock,
  FolderKanban,
  IdCard,
  ListTodo,
  MapPin,
  MessagesSquare,
  GraduationCap,
  LayoutGrid,
  Receipt,
  ReceiptText,
  Settings,
  UserCog,
  UserPlus,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

import type { NavGroup, NavIcon, NavItem } from "./navigation";

const icons: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutGrid,
  leads: UserPlus,
  students: GraduationCap,
  reviews: ClipboardCheck,
  payments: Banknote,
  reviewers: Users,
  earnings: Wallet,
  users: UserCog,
  settings: Settings,
  expenses: Receipt,
  reports: ChartColumn,
  claims: ReceiptText,
  projects: FolderKanban,
  clients: Building2,
  visits: MapPin,
  consultations: MessagesSquare,
  employees: IdCard,
  worklogs: Clock,
  leave: CalendarOff,
  tasks: ListTodo,
  profile: UserRound,
};

function isActive(pathname: string, href: string, all: NavItem[]) {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  // Prefer the most specific match (e.g. /settings/users over /settings).
  return !all.some((other) => other.href !== href && other.href.startsWith(href) && pathname.startsWith(other.href));
}

/** Vertical navigation: icon bubbles, with a dark pill for the current page. */
export function SidebarNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const all = groups.flatMap((g) => g.items);

  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      {groups.map((group, i) => (
        <div key={group.label ?? i}>
          {group.label && <p className="text-ink mb-2 px-2 text-sm font-semibold">{group.label}</p>}
          <ul className="flex flex-col gap-1">
            {group.items.map((item) => {
              const Icon = icons[item.icon];
              const active = isActive(pathname, item.href, all);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-full p-1.5 pr-4 text-sm font-medium transition-colors",
                      active ? "bg-navy-900 text-white shadow-md" : "text-ink hover:bg-white/70",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 place-items-center rounded-full",
                        active ? "bg-white/15" : "bg-white/80 ring-1 ring-white",
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Compact horizontal navigation for small screens. */
export function MobileNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const all = groups.flatMap((g) => g.items);
  return (
    <nav aria-label="Main" className="flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-3">
      {all.map((item) => {
        const active = isActive(pathname, item.href, all);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-sm font-medium",
              active ? "bg-navy-900 text-white" : "text-ink bg-white/80 ring-1 ring-white",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
