/** Mask an email for logs: "jane.doe@example.com" -> "ja***@example.com". */
export function maskEmail(email: unknown): string {
  if (typeof email !== "string" || !email.includes("@")) return "***";
  const [local, domain] = email.split("@");
  return `${local.slice(0, 2)}***@${domain}`;
}
