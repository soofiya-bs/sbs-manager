# SBS Manager

Internal operations tool for SBS — a remote-first company offering personalised mentorship (Agentic AI, Applied AI, Gen AI), web and software development, AI-powered applications and custom agents.

## Scope

| Phase | Area                                                                                                                                                                                                                               | Status  |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1     | **Mentorship core** — leads, student profiles, orientation & assessed level, custom weekly roadmaps, paid weekly reviews with scorecards, UPI payment collection, PDF receipts, reviewer earnings & payouts, role-based dashboards | ✅      |
| 2     | Finance — company expenses, employee expense claims with receipt uploads, income vs. expense reporting                                                                                                                             | Planned |
| 3     | People & projects — employees (freelance / part-time / full-time), work logs, leave, clients, projects, milestones, Kanban, client visits                                                                                          | Planned |
| 4     | Student portal enhancements, email notifications, Razorpay UPI, Google Calendar                                                                                                                                                    | Planned |

### Mentorship rules encoded in the system

- Orientation is a paid first session (default ₹1,500); it records the student's **assessed level**.
- Weekly modules are self-learning; each student has a **custom roadmap**.
- Reviews are paid per session; the price is set per review. A **repeat** outcome means the week is reviewed — and paid for — again.
- **Freshers** (never explored or worked in any tech stack) cannot join **Gen AI** unless an admin records an override with a reason. Enforced in the database.
- External reviewers earn their hourly rate (default ₹400/hour) per completed review; the rate is snapshotted at completion.

## Architecture

- **Next.js 16** (App Router, Server Components, Server Actions), **TypeScript** (strict), **Tailwind CSS v4**.
- **Supabase**: Postgres, Auth (email/password + Google), Row Level Security.
- **Zod** validates every input on the server; the database re-validates with constraints.

```
src/
  app/                 routes (thin: auth check → query → render)
  features/<domain>/   schemas, server actions, queries and UI per domain
  components/ui/       design system (blue & white)
  lib/                 auth DAL, Supabase clients, money/UPI/date utilities
supabase/
  migrations/          schema, RLS policies, business-rule triggers, procedures
  tests/               pgTAP tests for access control and business rules
```

### Security model

- **Invitation-only**: public sign-up is disabled. Roles live in `app_metadata` (not user-editable) and on `profiles`.
- **Defence in depth**: every page and Server Action re-checks the session and role (`src/lib/auth/dal.ts`), and **Postgres RLS** independently restricts every row — reviewers see only students they are assigned to; students see only their own data; nothing is readable anonymously.
- Multi-row operations (scorecards, payouts, enrollment switches) run as `SECURITY DEFINER` procedures with explicit authorization checks and row locks (no double payouts).
- Money is stored as **integer paise**. Paid payments are immutable except for refund; receipt numbers are issued once by the database.
- Per-request **CSP nonce**, HSTS, frame denial and strict referrer policy; open-redirect and `javascript:` URL protection; generic auth errors (no account enumeration).
- The service-role key is used only for account provisioning, server-side, after an admin check.
- All changes to business tables are written to an append-only **audit log**.

## Getting started

Requirements: **Node.js 22+**, Docker Desktop.

```bash
npm install
npx supabase start                 # local Postgres/Auth (first run downloads images)
cp .env.example .env.local         # fill keys from `npx supabase status`
npm run create-admin -- you@example.com "Your Name"   # prints a one-time set-password link
npm run dev                        # http://localhost:3000
```

Local emails (invitations, password resets) are visible in Mailpit at http://127.0.0.1:54324.

### Scripts

| Command                             | Purpose                                              |
| ----------------------------------- | ---------------------------------------------------- |
| `npm run dev` / `build` / `start`   | Develop / build / serve                              |
| `npm run lint`, `npm run typecheck` | Static checks                                        |
| `npm test`                          | Unit tests (Vitest)                                  |
| `npm run test:db`                   | Database tests (pgTAP) — RLS and business rules      |
| `npm run db:reset`                  | Rebuild the local database from migrations           |
| `npm run db:types`                  | Regenerate `database.types.ts` after a schema change |

## Deployment

1. Create a Supabase project; run `npx supabase link` and `npx supabase db push`.
2. In Supabase Auth settings: **disable sign-ups**, set the Site URL, add `<site>/auth/callback` and `<site>/auth/confirm` as redirect URLs, and use the templates in `supabase/templates/` for Invite and Reset Password emails.
3. Deploy to Vercel with the variables from `.env.example`.
4. Run `npm run create-admin` against production to create the first administrator.

Google sign-in: create OAuth credentials, enable the Google provider in Supabase, and set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`. Only invited emails can sign in.
