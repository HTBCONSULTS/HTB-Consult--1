// Validation for the public /pay page. The page shows the same list (see src/pages/Pay.tsx).
// Limits keep each charge above Stripe's minimum (about US$0.50) and below a sensible ceiling.
export const PAY_CURRENCIES = {
  GBP: { symbol: "£", min: 1, max: 10000 },
  USD: { symbol: "$", min: 1, max: 15000 },
  EUR: { symbol: "€", min: 1, max: 12000 },
  NGN: { symbol: "₦", min: 1000, max: 15000000 },
  CAD: { symbol: "CA$", min: 1, max: 20000 },
  AUD: { symbol: "A$", min: 1, max: 20000 },
} as const;
export type PayCurrency = keyof typeof PAY_CURRENCIES;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Parsed = { value?: { name: string; email: string; description: string; currency: PayCurrency; amountMinor: number }; error?: string };

/** Returns { value } with the amount in the currency's minor unit (pence, cents, kobo), or { error } for the payer. */
export function parsePayLinkInput(body: any): Parsed {
  const b = body || {};
  const name = String(b.name ?? "").trim().slice(0, 120);
  const email = String(b.email ?? "").trim().toLowerCase();
  const description = String(b.description ?? "").trim().slice(0, 200);
  const currency = String(b.currency ?? "GBP").trim().toUpperCase();
  const amount = Number(String(b.amount ?? "").replace(/[£$€₦,\s]|CA|A(?=\$)/g, ""));

  if (!name) return { error: "Please enter your full name." };
  if (!EMAIL_RE.test(email) || email.length > 200) return { error: "Please enter a valid email address." };
  if (!(currency in PAY_CURRENCIES)) return { error: "Please choose a supported currency." };
  const { symbol, min, max } = PAY_CURRENCIES[currency as PayCurrency];
  if (!Number.isFinite(amount) || amount < min || amount > max) {
    return { error: `Please enter an amount between ${symbol}${min.toLocaleString("en-GB")} and ${symbol}${max.toLocaleString("en-GB")}.` };
  }
  const amountMinor = Math.round(amount * 100);
  if (Math.abs(amount * 100 - amountMinor) > 1e-6) return { error: "The amount can have at most two decimal places." };

  return { value: { name, email, description, currency: currency as PayCurrency, amountMinor } };
}
