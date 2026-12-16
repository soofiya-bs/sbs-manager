#!/usr/bin/env node
/**
 * Bootstraps the first administrator (signups are disabled, so the first
 * account must be created out-of-band).
 *
 *   node --env-file=.env.local scripts/create-admin.mjs <email> "<Full Name>"
 *
 * Prints a one-time link to set the password. Run it against production by
 * pointing the env file at the production project.
 */
import { createClient } from "@supabase/supabase-js";

const [email, fullName] = process.argv.slice(2);
if (!email || !fullName) {
  console.error('Usage: node --env-file=.env.local scripts/create-admin.mjs <email> "<Full Name>"');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
if (!url || !serviceKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

const { data: created, error } = await admin.auth.admin.createUser({
  email,
  email_confirm: true,
  app_metadata: { role: "admin" },
  user_metadata: { full_name: fullName },
});
if (error) {
  console.error(`Could not create the user: ${error.message}`);
  process.exit(1);
}

const { error: profileError } = await admin
  .from("profiles")
  .update({ role: "admin", is_active: true, full_name: fullName })
  .eq("id", created.user.id);
if (profileError) {
  await admin.auth.admin.deleteUser(created.user.id);
  console.error(`Could not activate the profile: ${profileError.message}`);
  process.exit(1);
}

const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "recovery", email });
if (linkError) {
  console.error(
    `Admin created, but the password link failed: ${linkError.message}. Use "Forgot password" on the login page.`,
  );
  process.exit(0);
}

const tokenHash = link.properties.hashed_token;
console.log(`Admin ${email} created.`);
console.log(`Set the password (one-time link):\n${siteUrl}/auth/confirm?token_hash=${tokenHash}&type=recovery`);
