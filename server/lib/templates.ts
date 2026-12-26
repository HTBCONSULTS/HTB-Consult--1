/** Default email templates. Admins can edit these in the Communications screen; this list only seeds missing ones. */
export interface TemplateDef { key: string; name: string; subject: string; body: string; variables: string[] }

export const DEFAULT_TEMPLATES: TemplateDef[] = [
  { key: "welcome", name: "Account registration", variables: ["name"],
    subject: "Welcome to HTB Academy",
    body: "Hello {{name}},\n\nYour HTB Academy account is ready. You can browse courses, join a cohort and follow your learning from your dashboard.\n\nWe are glad to have you." },
  { key: "enrolment_confirmation", name: "Enrolment confirmation", variables: ["name", "course", "cohort", "start_date", "link"],
    subject: "You are enrolled: {{course}}",
    body: "Hello {{name}},\n\nYou are enrolled in {{course}}{{cohort}}.\n\nStart date: {{start_date}}\n\nOpen your course: {{link}}" },
  { key: "payment_confirmation", name: "Payment confirmation", variables: ["name", "course", "amount", "receipt", "link"],
    subject: "Payment received for {{course}}",
    body: "Hello {{name}},\n\nWe have received your payment of {{amount}} for {{course}}. Your receipt number is {{receipt}}.\n\nYou can view and print it here: {{link}}" },
  { key: "payment_reminder", name: "Outstanding payment reminder", variables: ["name", "course", "balance", "reference", "link"],
    subject: "Payment reminder for {{course}}",
    body: "Hello {{name}},\n\nYour registration for {{course}} still has {{balance}} outstanding. Your place is held for now.\n\nPayment reference: {{reference}}\n\nView your invoice: {{link}}\n\nIf you have already paid, please ignore this message and we will confirm shortly." },
  { key: "waitlist_offer", name: "Waiting list place offered", variables: ["name", "course", "link"],
    subject: "A place has opened on {{course}}",
    body: "Hello {{name}},\n\nA place has opened on {{course}}. Please complete your registration as soon as you can so that we can keep it for you.\n\n{{link}}" },
  { key: "training_welcome", name: "Training welcome information", variables: ["name", "course", "cohort", "start_date", "schedule", "link"],
    subject: "Welcome to {{course}}",
    body: "Hello {{name}},\n\nWelcome to {{course}}{{cohort}}. Your training starts on {{start_date}}.\n\nSchedule: {{schedule}}\n\nEverything you need is here: {{link}}" },
  { key: "class_reminder", name: "Upcoming class reminder", variables: ["name", "course", "cohort", "start_date", "schedule", "link"],
    subject: "Reminder: {{course}} starts {{start_date}}",
    body: "Hello {{name}},\n\nThis is a reminder that {{course}}{{cohort}} starts on {{start_date}}.\n\nSchedule: {{schedule}}\n\nJoin details are in your dashboard: {{link}}" },
  { key: "schedule_change", name: "Course schedule change", variables: ["name", "course", "cohort", "details", "link"],
    subject: "Schedule change for {{course}}",
    body: "Hello {{name}},\n\nThe schedule for {{course}}{{cohort}} has changed.\n\n{{details}}\n\nLatest details: {{link}}" },
  { key: "assignment_deadline", name: "Assignment deadline reminder", variables: ["name", "course", "assignment", "due_date", "link"],
    subject: "Assignment due soon: {{assignment}}",
    body: "Hello {{name}},\n\n{{assignment}} for {{course}} is due on {{due_date}}.\n\n{{link}}" },
  { key: "assessment_feedback", name: "Assessment feedback", variables: ["name", "course", "assessment", "link"],
    subject: "Feedback is ready for {{assessment}}",
    body: "Hello {{name}},\n\nFeedback on {{assessment}} for {{course}} is now available.\n\n{{link}}" },
  { key: "course_completion", name: "Course completion", variables: ["name", "course", "link"],
    subject: "Congratulations on completing {{course}}",
    body: "Hello {{name}},\n\nCongratulations. You have completed {{course}}.\n\n{{link}}" },
  { key: "certificate_available", name: "Certificate available", variables: ["name", "course", "link"],
    subject: "Your certificate for {{course}} is ready",
    body: "Hello {{name}},\n\nYour certificate for {{course}} is ready. You can view it and share its verification link here: {{link}}" },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Replaces {{placeholders}}. Unknown placeholders become empty so nothing odd reaches a learner. */
export function fillTemplate(text: string, vars: Record<string, string | number | null | undefined>): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_m, k: string) => String(vars[k] ?? ""));
}

/** Plain-text body to branded HTML: paragraphs, line breaks, and links made clickable. All values are escaped. */
export function bodyToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.6">${esc(p).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#b8892b">$1</a>')}</p>`)
    .join("");
}

export function wrapEmail(subject: string, bodyHtml: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f4f1ea;font-family:'Segoe UI',Arial,sans-serif;color:#1c2b27">
<div style="max-width:560px;margin:0 auto;padding:32px 16px">
<div style="background:#0e2a23;color:#e9c46a;padding:18px 24px;font-weight:600;letter-spacing:.04em">HTB ACADEMY</div>
<div style="background:#fff;padding:28px 24px;font-size:15px">${bodyHtml}</div>
<div style="padding:16px 24px;font-size:12px;color:#6b7a75">HTB Consults. You are receiving this because you have an account with HTB Academy.</div>
</div></body></html>`;
}

/** Template seed as SQL. Dollar quoting keeps the text exactly as written. */
export function templateSeedSql(): string {
  const rows = DEFAULT_TEMPLATES.map((t) => `($t$${t.key}$t$, $t$${t.name}$t$, $t$${t.subject}$t$, $t$${t.body}$t$, $t$${t.variables.join(",")}$t$)`).join(",\n");
  return `INSERT INTO email_templates (key, name, subject, body, variables) VALUES\n${rows}\nON CONFLICT (key) DO NOTHING;`;
}
