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
  | "claims"
  | "projects"
  | "clients"
  | "visits"
  | "consultations"
  | "employees"
  | "worklogs"
  | "leave"
  | "tasks"
  | "profile";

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
          label: "Projects",
          items: [
            { href: "/projects", label: "Projects", icon: "projects" },
            { href: "/clients", label: "Clients", icon: "clients" },
          ],
        },
        {
          label: "Appointments",
          items: [
            { href: "/visits", label: "Client visits", icon: "visits" },
            { href: "/consultations", label: "Consultations", icon: "consultations" },
          ],
        },
        {
          label: "People",
          items: [
            { href: "/employees", label: "Employees", icon: "employees" },
            { href: "/work-logs", label: "Work logs", icon: "worklogs" },
            { href: "/leave", label: "Leave", icon: "leave" },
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
            { href: "/tasks", label: "My tasks", icon: "tasks" },
            { href: "/projects", label: "Projects", icon: "projects" },
          ],
        },
        {
          label: "My work",
          items: [
            { href: "/work-logs", label: "Work log", icon: "worklogs" },
            { href: "/leave", label: "Leave", icon: "leave" },
            { href: "/claims", label: "Expense claims", icon: "claims" },
          ],
        },
        {
          label: "Appointments",
          items: [
            { href: "/visits", label: "Client visits", icon: "visits" },
            { href: "/consultations", label: "Consultations", icon: "consultations" },
          ],
        },
      ];
    case "student":
      return [
        {
          items: [
            { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
            { href: "/reviews", label: "My reviews", icon: "reviews" },
            { href: "/profile", label: "My profile", icon: "profile" },
          ],
        },
      ];
  }
}
