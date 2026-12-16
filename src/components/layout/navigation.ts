import type { CurrentUser } from "@/lib/auth/dal";

export type NavIcon =
  | "dashboard"
  | "leads"
  | "students"
  | "reviews"
  | "payments"
  | "reviewers"
  | "earnings"
  | "users"
  | "settings"
  | "expenses"
  | "reports"
  | "claims";

export type NavItem = { href: string; label: string; icon: NavIcon };
export type NavGroup = { label?: string; items: NavItem[] };

export function navigationFor(user: CurrentUser): NavGroup[] {
  switch (user.role) {
    case "admin":
      return [
        { items: [{ href: "/dashboard", label: "Dashboard", icon: "dashboard" }] },
        {
          label: "Mentorship",
          items: [
            { href: "/leads", label: "Leads", icon: "leads" },
            { href: "/students", label: "Students", icon: "students" },
            { href: "/reviews", label: "Reviews", icon: "reviews" },
            { href: "/reviewers", label: "Reviewers", icon: "reviewers" },
          ],
        },
        {
          label: "Finance",
          items: [
            { href: "/payments", label: "Payments", icon: "payments" },
            { href: "/expenses", label: "Expenses", icon: "expenses" },
            { href: "/reports", label: "Reports", icon: "reports" },
          ],
        },
        {
          label: "Admin",
          items: [
            { href: "/settings/users", label: "Users", icon: "users" },
            { href: "/settings", label: "Settings", icon: "settings" },
          ],
        },
      ];
    case "reviewer":
      return [
        {
          items: [
            { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
            { href: "/reviews", label: "My reviews", icon: "reviews" },
            { href: "/earnings", label: "Earnings", icon: "earnings" },
          ],
        },
      ];
    case "employee":
      return [
        {
          items: [
            { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
            { href: "/claims", label: "My claims", icon: "claims" },
          ],
        },
      ];
    case "student":
      return [{ items: [{ href: "/dashboard", label: "Dashboard", icon: "dashboard" }] }];
  }
}
