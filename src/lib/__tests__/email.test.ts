import { describe, expect, it } from "vitest";

import { buildIcs, escapeText, foldLine, icsDate, parseCalendarEvent } from "@/lib/email/ics";
import { escapeHtml, renderEmail } from "@/lib/email/template";

const people = {
  organizerEmail: "no-reply@sbs.local",
  organizerName: "SBS",
  attendeeEmail: "stu@sbs.test",
  attendeeName: "Asha Rao",
};

const event = {
  uid: "review-1@sbs-manager",
  title: "SBS Agentic AI review · week 3",
  start: "2026-12-20T13:30:00.000Z",
  minutes: 60,
  url: "https://meet.google.com/abc-defg-hij",
  method: "REQUEST" as const,
  sequence: 1766000000,
};

describe("calendar invites", () => {
  it("escapes text per RFC 5545", () => {
    expect(escapeText("a;b,c\\d\ne")).toBe("a\\;b\\,c\\\\d\\ne");
  });

  it("formats UTC timestamps", () => {
    expect(icsDate(new Date("2026-12-20T13:30:00.000Z"))).toBe("20261220T133000Z");
  });

  it("folds long lines at 75 octets without splitting characters", () => {
    const folded = foldLine(`SUMMARY:${"₹".repeat(40)}`);
    for (const line of folded.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, "")).toBe(`SUMMARY:${"₹".repeat(40)}`);
  });

  it("builds a request with times, link, people and a reminder", () => {
    const ics = buildIcs(event, people, new Date("2026-12-18T00:00:00Z"));
    expect(ics).toContain("METHOD:REQUEST\r\n");
    expect(ics).toContain("UID:review-1@sbs-manager\r\n");
    expect(ics).toContain("DTSTART:20261220T133000Z\r\n");
    expect(ics).toContain("DTEND:20261220T143000Z\r\n");
    expect(ics).toContain("URL:https://meet.google.com/abc-defg-hij\r\n");
    expect(ics).toContain("mailto:stu@sbs.test");
    expect(ics).toContain("STATUS:CONFIRMED");
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("builds a cancellation that removes the event", () => {
    const ics = buildIcs({ ...event, method: "CANCEL" }, people);
    expect(ics).toContain("METHOD:CANCEL");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics).not.toContain("VALARM");
  });

  it("drops non-https meeting links and refuses header injection", () => {
    const ics = buildIcs({ ...event, url: "javascript:alert(1)" }, { ...people, attendeeName: 'Evil"\r\nX:1' });
    expect(ics).not.toContain("javascript:");
    expect(ics).not.toMatch(/\r\nX:1/);
    expect(() => buildIcs(event, { ...people, attendeeEmail: "a@b\r\nX:1" })).toThrow();
  });

  it("parses only well-formed stored events", () => {
    expect(parseCalendarEvent({ event })).toEqual(event);
    expect(parseCalendarEvent({})).toBeNull();
    expect(parseCalendarEvent({ event: { ...event, method: "PUBLISH" } })).toBeNull();
  });
});

describe("email template", () => {
  it("escapes every dynamic value", () => {
    expect(escapeHtml(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
    const { html, text } = renderEmail({
      greetingName: "<b>Asha</b> Rao",
      title: "Payment due: ₹1,500 <script>",
      body: "Line one\nLine two",
      actionUrl: "http://localhost:3000/payments/1",
      actionLabel: "Pay online",
    });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>Asha</b>");
    expect(html).toContain("Line one<br>Line two");
    expect(html).toContain('href="http://localhost:3000/payments/1"');
    expect(text).toContain("Pay online: http://localhost:3000/payments/1");
  });

  it("omits links that are not http(s)", () => {
    const { html } = renderEmail({ greetingName: "A", title: "T", actionUrl: "javascript:alert(1)" });
    expect(html).not.toContain("javascript:");
  });
});
