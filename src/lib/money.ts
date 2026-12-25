export const STATUS_LABEL = {
  pending: "Pending",
  partially_paid: "Partially paid",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
  waived: "Waived",
} as const;

export function formatMoney(amount: number, currency: string): string {
  const symbol = currency === "GBP" ? "£" : currency === "NGN" ? "₦" : `${currency} `;
  return `${symbol}${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
