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
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="bg-brand-800 hidden flex-col justify-between p-12 text-white lg:flex">
        <div className="flex items-center gap-2">
          <span className="text-brand-800 grid size-9 place-items-center rounded-lg bg-white font-bold">S</span>
          <span className="text-lg font-semibold">SBS Manager</span>
        </div>
        <div>
          <h1 className="text-3xl leading-tight font-semibold">
            One place for mentorship, finance,
            <br />
            people and projects.
          </h1>
          <p className="text-brand-200 mt-3">Internal tool. Access is by invitation only.</p>
        </div>
        <p className="text-brand-300 text-sm">© {new Date().getFullYear()} SBS</p>
      </div>

      <div className="flex items-center justify-center bg-white px-6 py-12">
        <div className="w-full max-w-sm">
          <h2 className="text-ink text-2xl font-semibold">Sign in</h2>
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
