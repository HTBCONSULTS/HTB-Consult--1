/** Public base URL of the Academy site, without a trailing slash. Set FRONTEND_URL per environment. */
export function appBaseUrl(): string {
  return (process.env.FRONTEND_URL || "https://academy.htbconsults.com").replace(/\/+$/, "");
}
