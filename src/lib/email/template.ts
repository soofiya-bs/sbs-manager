/** Plain, client-safe HTML email. Every dynamic value is escaped. */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type EmailContent = {
  greetingName: string;
  title: string;
  body?: string | null;
  actionLabel?: string;
  actionUrl?: string | null;
  footnote?: string;
};

export function renderEmail(content: EmailContent): { html: string; text: string } {
  const firstName = content.greetingName.trim().split(/\s+/)[0] || "there";
  const action =
    content.actionUrl && /^https?:\/\//.test(content.actionUrl)
      ? `<p style="margin:28px 0 8px"><a href="${escapeHtml(content.actionUrl)}" style="background:#0b1b3f;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;display:inline-block">${escapeHtml(content.actionLabel ?? "Open in SBS Manager")}</a></p>`
      : "";
  const body = content.body
    ? `<p style="margin:12px 0 0;color:#334155;line-height:1.6">${escapeHtml(content.body).replace(/\n/g, "<br>")}</p>`
    : "";
  const footnote = escapeHtml(content.footnote ?? "You are receiving this because you have an SBS Manager account.");

  const html = `<!doctype html>
<html lang="en"><body style="margin:0;background:#eef4ff;font-family:Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;padding:32px">
<tr><td>
<p style="margin:0 0 24px;font-weight:700;color:#0b1b3f;font-size:18px"><span style="background:#0b1b3f;color:#fff;border-radius:10px;padding:4px 10px;margin-right:8px">S</span>SBS</p>
<p style="margin:0;color:#64748b">Hi ${escapeHtml(firstName)},</p>
<h1 style="margin:8px 0 0;font-size:20px;color:#0b1b3f">${escapeHtml(content.title)}</h1>
${body}
${action}
<p style="margin:28px 0 0;color:#94a3b8;font-size:12px">${footnote}</p>
</td></tr></table></td></tr></table>
</body></html>`;

  const text = [
    `Hi ${firstName},`,
    "",
    content.title,
    content.body ?? "",
    "",
    content.actionUrl ? `${content.actionLabel ?? "Open"}: ${content.actionUrl}` : "",
    "",
    content.footnote ?? "You are receiving this because you have an SBS Manager account.",
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");

  return { html, text };
}
