// Validation for the public /pay page. Shared by the API route and its test.
export const PAY_LINK_MIN_GBP = 1;
export const PAY_LINK_MAX_GBP = 10000;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Returns { value } with the amount in pence, or { error } with a message for the payer. */
export function parsePayLinkInput(body: any): { value?: { name: string; email: string; description: string; amountPence: number }; error?: string } {
  const b = body || {};
  const name = String(b.name ?? "").trim().slice(0, 120);
  const email = String(b.email ?? "").trim().toLowerCase();
  const description = String(b.description ?? "").trim().slice(0, 200);
  const amount = Number(String(b.amount ?? "").replace(/[£,\s]/g, ""));

  if (!name) return { error: "Please enter your full name." };
  if (!EMAIL_RE.test(email) || email.length > 200) return { error: "Please enter a valid email address." };
  if (!Number.isFinite(amount) || amount < PAY_LINK_MIN_GBP || amount > PAY_LINK_MAX_GBP) {
    return { error: `Please enter an amount between £${PAY_LINK_MIN_GBP} and £${PAY_LINK_MAX_GBP.toLocaleString("en-GB")}.` };
  }
  const amountPence = Math.round(amount * 100);
  if (Math.abs(amount * 100 - amountPence) > 1e-6) return { error: "The amount can have at most two decimal places." };

  return { value: { name, email, description, amountPence } };
}
