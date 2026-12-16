"use client";

import {
  Banknote,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Settings,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

import type { NavIcon, NavItem } from "./navigation";

const icons: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  leads: UserPlus,
  students: GraduationCap,
  reviews: ClipboardCheck,
  payments: Banknote,
  reviewers: Users,
  earnings: Wallet,
  users: UserCog,
  settings: Settings,
};

function isActive(pathname: string, href: string, items: NavItem[]) {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  // Prefer the most specific match (e.g. /settings/users over /settings).
  return !items.some((other) => other.href !== href && other.href.startsWith(href) && pathname.startsWith(other.href));
}

export function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = icons[item.icon];
        const active = isActive(pathname, item.href, items);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-white/15 text-white" : "text-brand-100 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
