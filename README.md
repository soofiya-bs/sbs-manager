# SBS Manager

Internal operations tool for SBS — a remote-first company offering personalised mentorship (Agentic AI, Applied AI, Gen AI), web and software development, AI-powered applications and custom agents.

## Scope

| Phase | Area                                                                                                                                                                                                                                                                     | Status |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| 1     | **Mentorship core** — leads, student profiles, orientation & assessed level, custom weekly roadmaps, paid weekly reviews with scorecards, UPI payment collection, PDF receipts, reviewer earnings & payouts, role-based dashboards                                       | ✅     |
| 2     | **Finance** — company expenses, employee expense claims with receipt uploads and approval, income vs. expense reports with CSV export                                                                                                                                    | ✅     |
| 3     | **People & projects** — employees (freelance / part-time / full-time) with pay and UPI, daily work logs, leave approvals, clients, projects with milestones and client billing, Kanban task boards, client visits linked to travel claims                                | ✅     |
| 4     | **Student portal & notifications** — in-app notifications for every role, matching emails (Google Workspace SMTP), calendar invites for reviews and orientations, Razorpay online payments with automatic receipts, weekly progress and work links, review details pages | ✅     |

### Mentorship rules encoded in the system

- An admin adds a student with contact details and invites them. The **student fills in their own basic details** (background, current work, goal, fresher status) from the portal; **the evaluation** (assessed level and notes) is written only by admins and the student's reviewers. The database enforces who may change which fields, and fresher status locks once the student is assessed.
- Orientation is a paid first session (default ₹1,500); it records the student's **assessed level**.
- Weekly modules are self-learning; each student has a **custom roadmap**.
- Reviews are paid per session; the price is set per review. A **repeat** outcome means the week is reviewed — and paid for — again.
- **Freshers** (never explored or worked in any tech stack) — and students who have not yet answered — cannot join **Gen AI** unless an admin records an override with a reason. Enforced in the database.
- External reviewers earn their hourly rate (default ₹400/hour) per completed review; the rate is snapshotted at completion.

### Finance rules encoded in the system

- An admin's entry is a **company expense** (already paid); an employee's entry is a **claim** for reimbursement. The database decides which from the caller's role, so neither can be forged.
- Claims need a receipt (PDF, PNG, JPG or WebP, up to 5 MB; checked by file signature, not name) and move **pending → approved → reimbursed**, or **pending → rejected** with a reason the claimant sees.
- Employees can edit or delete only their own pending claims; approved amounts and receipts are locked, and reimbursed claims cannot be deleted.
- Reports count fees on the date paid, company spend and approved/reimbursed claims on the date spent, and reviewer payouts on the date paid. The default range is the Indian financial year (April–March).

### People & project rules encoded in the system

- Contract value and client billing live in an **admin-only** table, so team members on a project never see money.
- Team members see only the projects they are on, and the clients of those projects. Every project member can see and move the project's tasks; only the author or an admin deletes one.
- Tasks are assigned only to project members; removing someone from a project unassigns their open tasks.
- Work logs: up to 16 hours a day, no future dates, and employees can add or remove entries only within the last 7 days.
- Leave starts **pending**; an admin approves or rejects it (a rejection needs a reason). Overlapping requests are refused. Employees can cancel pending leave or approved leave that has not started.
- A received client payment is locked (amount and date) and counts as **project income** in the finance report on the date received.
- Client visits are recorded by the person who went; a travel claim can be linked only to the claimant's own visit.

### Notifications & payment rules encoded in the system

- Notifications are written by **database triggers** on reviews, orientations, scorecards, payments, claims, leave and tasks, so no code path can forget one and users cannot forge them. Each row is both the in-app notice and an email job (outbox).
- Emails are sent right after the request that caused them, and a scheduled job (`/api/cron/notifications`) retries failures with back-off (up to 5 attempts) and queues **review reminders** the day before. Inactive accounts are not emailed.
- Scheduling, moving, reassigning or cancelling a review or orientation emails a **calendar invite** (.ics) that adds, updates or removes the event in Google Calendar, Outlook or Apple Calendar.
- **Razorpay**: the amount always comes from the database. A payment is marked paid only after the Checkout signature (HMAC) is verified and Razorpay confirms it was captured, or from a signed webhook. Confirmation is idempotent; a second payment for an already-settled fee is not recorded and alerts the admins. Only Razorpay can set the _Razorpay_ method; staff record UPI, bank and cash by hand.
- Students mark roadmap weeks done and share an `https://` link to their work; the reviewer of that week is notified.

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
- Receipts live in a **private** Storage bucket; each user can upload only into their own folder. Files are served through an authenticated route under a sandboxed, script-free CSP with `nosniff`, never from a public URL.
- CSV exports neutralise spreadsheet formulas (CSV injection).

## Getting started

Requirements: **Node.js 22+**, Docker Desktop.

```bash
npm install
npx supabase start                 # local Postgres/Auth (first run downloads images)
cp .env.example .env.local         # fill keys from `npx supabase status`
npm run create-admin -- you@example.com "Your Name"   # prints a one-time set-password link
npm run dev                        # http://localhost:3000
```

Local emails (invitations, password resets, notifications with calendar invites) are visible in Mailpit at http://127.0.0.1:54324; the app sends to its SMTP port 54325.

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
   - **Email**: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER` = the Workspace mailbox, `SMTP_PASSWORD` = an [app password](https://support.google.com/accounts/answer/185833), `MAIL_FROM` = `SBS <that mailbox>`.
   - **Razorpay**: API key id and secret from the dashboard, and a webhook to `<site>/api/razorpay/webhook` for `payment.captured` and `order.paid` with `RAZORPAY_WEBHOOK_SECRET`. Test with `rzp_test_` keys first.
   - **Scheduled job**: call `GET <site>/api/cron/notifications` with `Authorization: Bearer <CRON_SECRET>` every 5–15 minutes: a Vercel Cron job in `vercel.json` (Vercel sends this header from `CRON_SECRET`) or any external scheduler.
4. Run `npm run create-admin` against production to create the first administrator.

Google sign-in: create OAuth credentials, enable the Google provider in Supabase, and set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`. Only invited emails can sign in.
