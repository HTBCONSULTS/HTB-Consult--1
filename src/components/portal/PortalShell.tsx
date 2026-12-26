import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MoreHorizontal, X } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import htbLogo from "@/assets/htb-logo-gold.webp";

export interface PortalNavItem {
  icon: React.ElementType;
  label: string;
  path: string;
  badge?: number;
  /** Treat only an exact path as active (home pages such as /dashboard and /admin). */
  exact?: boolean;
}
export interface PortalNavGroup { title?: string; items: PortalNavItem[] }

interface Props {
  groups: PortalNavGroup[];
  /** Up to four items shown in the phone tab bar; a "More" tab opens everything else. */
  tabs: PortalNavItem[];
  brandSubtitle: string;
  homePath: string;
  /** Right side of the top bar (search, bell, user menu). */
  topbar: ReactNode;
  /** Bottom of the sidebar and of the "More" sheet (user card, sign out). */
  footer: (tone: "dark" | "light") => ReactNode;
  children: ReactNode;
}

const isActiveItem = (item: PortalNavItem, pathname: string) =>
  item.exact ? pathname === item.path : pathname === item.path || pathname.startsWith(item.path + "/");

const Badge = ({ n }: { n?: number }) =>
  n && n > 0 ? (
    <span className="ml-auto min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1 shrink-0">
      {n > 9 ? "9+" : n}
    </span>
  ) : null;

/**
 * Responsive application shell shared by the learner and admin areas.
 *  - desktop (lg+): full sidebar
 *  - tablet (md):   icon rail, labels in tooltips
 *  - phone:         top bar + bottom tab bar, "More" opens a sheet with every link
 */
const PortalShell = ({ groups, tabs, brandSubtitle, homePath, topbar, footer, children }: Props) => {
  const { pathname } = useLocation();
  const { mode } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => { setMoreOpen(false); }, [pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const tabActive = tabs.some((t) => isActiveItem(t, pathname));

  return (
    <div data-mode={mode} className="portal flex h-[100dvh] overflow-hidden bg-background text-foreground">
      {/* ── Sidebar: rail on tablet, full on desktop ───────────────────── */}
      <aside
        className="hidden md:flex md:w-[68px] lg:w-[250px] shrink-0 flex-col border-r"
        style={{ background: "hsl(var(--sidebar-background))", borderColor: "hsl(var(--sidebar-border))" }}
        aria-label="Primary"
      >
        <Link to={homePath} className="flex flex-col items-center lg:items-start px-3 lg:px-5 pt-5 pb-4 border-b" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
          <img src={htbLogo} alt="HTB Academy" className="h-9 lg:h-10 w-auto object-contain" />
          <span className="hidden lg:block mt-2 text-[10px] uppercase tracking-[0.2em] text-[#e2c77e]/80 font-semibold">{brandSubtitle}</span>
        </Link>

        <nav className="flex-1 overflow-y-auto py-3 px-2 lg:px-3 space-y-5">
          {groups.map((g, gi) => (
            <div key={gi}>
              {g.title && (
                <p className="hidden lg:block px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">{g.title}</p>
              )}
              {g.title && gi > 0 && <div className="lg:hidden mx-3 mb-2 h-px bg-white/10" />}
              <ul className="space-y-0.5">
                {g.items.map((item) => {
                  const active = isActiveItem(item, pathname);
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        title={item.label}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex items-center gap-3 h-10 px-3 justify-center lg:justify-start text-sm transition-colors ${
                          active ? "bg-white/10 text-white font-medium" : "text-white/65 hover:text-white hover:bg-white/5"
                        }`}
                      >
                        {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#c8a65a]" />}
                        <item.icon size={18} strokeWidth={active ? 2.2 : 1.7} className={active ? "text-[#e2c77e]" : ""} />
                        <span className="hidden lg:inline truncate">{item.label}</span>
                        <span className="hidden lg:contents"><Badge n={item.badge} /></span>
                        {item.badge ? <span className="lg:hidden absolute top-1.5 right-2 w-2 h-2 rounded-full bg-red-500" /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="hidden lg:block border-t p-3" style={{ borderColor: "hsl(var(--sidebar-border))" }}>{footer("dark")}</div>
      </aside>

      {/* ── Main column ────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 shrink-0 bg-card border-b border-border flex items-center gap-2 px-3 sm:px-5">
          <Link to={homePath} className="md:hidden flex items-center" aria-label="Home">
            <img src={htbLogo} alt="HTB Academy" className="h-8 w-auto object-contain" />
          </Link>
          {topbar}
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-20 md:pb-0 [scrollbar-gutter:stable]">
          {children}
        </main>
      </div>

      {/* ── Phone tab bar ──────────────────────────────────────────────── */}
      <nav
        className="portal-tabbar md:hidden fixed bottom-0 inset-x-0 z-40 border-t"
        style={{ background: "hsl(var(--sidebar-background))", borderColor: "hsl(var(--sidebar-border))" }}
        aria-label="Quick navigation"
      >
        <ul className="grid grid-cols-5">
          {tabs.slice(0, 4).map((t) => {
            const active = isActiveItem(t, pathname);
            return (
              <li key={t.path}>
                <Link to={t.path} aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-1 h-16 text-[11px] ${active ? "text-[#e2c77e]" : "text-white/60"}`}>
                  {active && <span className="absolute top-0 inset-x-5 h-[3px] bg-[#c8a65a]" />}
                  <span className="relative">
                    <t.icon size={21} strokeWidth={active ? 2.2 : 1.7} />
                    {t.badge ? <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-red-500" /> : null}
                  </span>
                  <span className="truncate max-w-full px-1">{t.label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen}
              className={`relative w-full flex flex-col items-center justify-center gap-1 h-16 text-[11px] ${!tabActive ? "text-[#e2c77e]" : "text-white/60"}`}>
              <MoreHorizontal size={21} />
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      {/* ── More sheet (phone) ─────────────────────────────────────────── */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="All sections">
          <div className="absolute inset-0 bg-black/55" onClick={() => setMoreOpen(false)} />
          <div className="portal-sheet absolute bottom-0 inset-x-0 max-h-[85dvh] overflow-y-auto bg-card text-card-foreground border-t-2 border-[#c8a65a]">
            <div className="sticky top-0 bg-card flex items-center justify-between px-4 h-14 border-b border-border">
              <p className="font-semibold">Menu</p>
              <button onClick={() => setMoreOpen(false)} className="p-2 -mr-2" aria-label="Close menu"><X size={20} /></button>
            </div>
            <div className="p-4 space-y-5">
              {groups.map((g, gi) => (
                <div key={gi}>
                  {g.title && <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-2">{g.title}</p>}
                  <div className="grid grid-cols-3 gap-2">
                    {g.items.map((item) => {
                      const active = isActiveItem(item, pathname);
                      return (
                        <Link key={item.path} to={item.path}
                          className={`relative flex flex-col items-center gap-1.5 py-3 px-1 text-center text-xs border ${
                            active ? "border-[#c8a65a] bg-[#c8a65a]/10 font-medium" : "border-border"
                          }`}>
                          <item.icon size={20} className={active ? "text-[#82642c]" : "text-muted-foreground"} />
                          <span className="leading-tight">{item.label}</span>
                          {item.badge ? <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" /> : null}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="border-t border-border pt-4">{footer("light")}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PortalShell;
