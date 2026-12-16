import type { Metadata } from "next";

import { env } from "@/lib/env";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  oauth: "Google sign-in failed. Please try again.",
  google_disabled: "Google sign-in is not enabled yet.",
  inactive: "Your account is not active. Please contact the administrator.",
  link: "That link is invalid or has expired. Request a new one.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const errorKey = typeof params.error === "string" ? params.error : undefined;

  return (
    <div className="grid min-h-screen gap-6 p-4 lg:grid-cols-2 lg:p-6">
      <div className="bg-navy-900 rounded-card relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <div
          aria-hidden
          className="bg-brand-500/30 pointer-events-none absolute -top-24 -right-24 size-96 rounded-full blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-cyan-400/20 blur-3xl"
        />
        <div className="flex items-center gap-2">
          <span className="text-navy-900 grid size-9 place-items-center rounded-xl bg-white font-bold">S</span>
          <span className="text-lg font-semibold">SBS Manager</span>
        </div>
        <div className="relative">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">
            One place for mentorship, finance,
            <br />
            people and projects.
          </h1>
          <p className="text-brand-200 mt-3">Internal tool. Access is by invitation only.</p>
        </div>
        <p className="text-brand-300 text-sm">© {new Date().getFullYear()} SBS</p>
      </div>

      <div className="flex items-center justify-center px-2 py-12">
        <div className="rounded-card shadow-soft w-full max-w-md bg-white/85 p-8 ring-1 ring-white backdrop-blur-sm">
          <h2 className="text-ink text-3xl font-semibold tracking-tight">Sign in</h2>
          <p className="text-muted mt-1 text-sm">Use the email your administrator invited.</p>
          <LoginForm
            next={next}
            googleEnabled={env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED}
            initialError={errorKey ? (ERRORS[errorKey] ?? "Sign-in failed.") : undefined}
          />
        </div>
      </div>
    </div>
  );
}
