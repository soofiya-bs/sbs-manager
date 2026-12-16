import type { CurrentUser } from "@/lib/auth/dal";

export type NavItem = { href: string; label: string; icon: NavIcon };

export type NavIcon =
  "dashboard" | "leads" | "students" | "reviews" | "payments" | "reviewers" | "earnings" | "users" | "settings";

export function navigationFor(user: CurrentUser): NavItem[] {
  switch (user.role) {
    case "admin":
      return [
        { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { href: "/leads", label: "Leads", icon: "leads" },
        { href: "/students", label: "Students", icon: "students" },
        { href: "/reviews", label: "Reviews", icon: "reviews" },
        { href: "/payments", label: "Payments", icon: "payments" },
        { href: "/reviewers", label: "Reviewers", icon: "reviewers" },
        { href: "/settings/users", label: "Users", icon: "users" },
        { href: "/settings", label: "Settings", icon: "settings" },
      ];
    case "reviewer":
      return [
        { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { href: "/reviews", label: "My reviews", icon: "reviews" },
        { href: "/earnings", label: "Earnings", icon: "earnings" },
      ];
    case "student":
    case "employee":
      return [{ href: "/dashboard", label: "Dashboard", icon: "dashboard" }];
  }
}
