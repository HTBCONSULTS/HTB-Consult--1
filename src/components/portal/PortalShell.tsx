import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, ChevronLeft, ChevronUp, MoreHorizontal } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import htbLogo from "@/assets/htb-logo-gold.webp";
import "@/styles/portal.css";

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
  /** Four items shown in the phone tab bar; a "More" tab opens everything else. */
  tabs: PortalNavItem[];
  brandSubtitle: string;
  homePath: string;
  /** Right side of the top bar (search, bell, user menu). */
  topbar: ReactNode;
  /** Bottom of the sidebar and of the menu sheet (user card, sign out). */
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

/** Goes one step back in the browser history, or to the section home when the page was opened directly. */
export const useGoBack = (fallback: string) => {
  const navigate = useNavigate();
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1); else navigate(fallback);
  }, [navigate, fallback]);
};

export const BackButton = ({ fallback, className = "" }: { fallback: string; className?: string }) => {
  const back = useGoBack(fallback);
  return (
    <button type="button" onClick={back} aria-label="Go back" title="Back" className={`portal-circle ${className}`}>
      <ChevronLeft size={20} strokeWidth={2.2} />
    </button>
  );
};

/** Round button that jumps to the end of a long page, or back to the top once the reader has scrolled. */
const ScrollButton = ({ target, watch }: { target: React.RefObject<HTMLElement>; watch: string }) => {
  const [state, setState] = useState<"hidden" | "down" | "up">("hidden");

  const measure = useCallback(() => {
    const el = target.current;
    if (!el) return;
    const room = el.scrollHeight - el.clientHeight;
    if (room < el.clientHeight * 1.2) return setState("hidden");      // short page: not needed
    const progress = el.scrollTop / room;
    setState(progress > 0.35 || el.scrollTop > 400 ? "up" : "down");
  }, [target]);

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    const t = window.setTimeout(measure, 400);
    return () => { el.removeEventListener("scroll", measure); ro.disconnect(); window.clearTimeout(t); };
  }, [target, measure, watch]);

  if (state === "hidden") return null;
  const go = () => {
    const el = target.current;
    if (!el) return;
    el.scrollTo({ top: state === "up" ? 0 : el.scrollHeight, behavior: "smooth" });
  };
  return (
    <button type="button" onClick={go} className="portal-fab portal-circle"
      aria-label={state === "up" ? "Scroll to top" : "Scroll to bottom"}>
      {state === "up" ? <ChevronUp size={22} strokeWidth={2.2} /> : <ChevronDown size={22} strokeWidth={2.2} />}
    </button>
  );
};

type Snap = "full" | "half";
const SNAP_VH: Record<Snap, number> = { full: 86, half: 52 };

/**
 * Menu sheet for phones. Drag the handle (or the title) down to make it shorter, drag further to close it,
 * drag up to open it fully. Tapping the dimmed area, pressing Escape or choosing a page also closes it.
 */
const MenuSheet = ({ groups, pathname, footer, onClose }: {
  groups: PortalNavGroup[]; pathname: string; footer: ReactNode; onClose: () => void;
}) => {
  const [snap, setSnap] = useState<Snap>("full");
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ y: number; t: number } | null>(null);

  const onDown = (e: React.PointerEvent) => {
    start.current = { y: e.clientY, t: Date.now() };
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    setDragY(Math.max(-80, e.clientY - start.current.y));
  };
  const onUp = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dy = e.clientY - start.current.y;
    const speed = dy / Math.max(1, Date.now() - start.current.t); // px per ms
    start.current = null;
    setDragging(false);
    setDragY(0);
    if (Math.abs(dy) < 6) { setSnap((s) => (s === "full" ? "half" : "full")); return; } // a tap on the handle toggles the height
    if (dy < -50) { setSnap("full"); return; }
    if (dy > 0) {
      if (snap === "half" && (dy > 90 || speed > 0.5)) { onClose(); return; }
      if (snap === "full") {
        if (dy > 260 || speed > 1.1) onClose();
        else if (dy > 90 || speed > 0.5) setSnap("half");
      }
    }
  };

  return (
    <div className="md:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="All sections">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={`portal-sheet ${dragging ? "is-dragging" : ""} absolute bottom-0 inset-x-0 flex flex-col bg-card text-card-foreground border-t-2 border-[#c8a65a]`}
        style={{ height: `${SNAP_VH[snap]}dvh`, transform: `translateY(${Math.max(0, dragY)}px)` }}
      >
        {/* Drag zone: handle + title */}
        <div className="shrink-0 touch-none select-none cursor-grab"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="flex justify-center pt-3 pb-2"><span className="h-1.5 w-12 rounded-full bg-muted-foreground/40" /></div>
          <div className="flex items-center justify-between px-5 pb-3">
            <p className="font-semibold text-lg">Menu</p>
            <p className="text-[11px] text-muted-foreground">Swipe down to close</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6 space-y-5 border-t border-border pt-4">
          {groups.map((g, gi) => (
            <div key={gi}>
              {g.title && <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-2 px-1">{g.title}</p>}
              <div className="grid grid-cols-3 gap-2.5">
                {g.items.map((item) => {
                  const active = isActiveItem(item, pathname);
                  return (
                    <Link key={item.path} to={item.path}
                      className={`relative flex flex-col items-center gap-2 py-3.5 px-1 text-center text-xs rounded-2xl border transition-colors ${
                        active ? "border-[#c8a65a] bg-[#c8a65a]/15 font-medium" : "border-border bg-background/60 active:bg-muted"
                      }`}>
                      <item.icon size={22} className={active ? "text-[#82642c]" : "text-muted-foreground"} />
                      <span className="leading-tight">{item.label}</span>
                      {item.badge ? <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500" /> : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="border-t border-border pt-4">{footer}</div>
        </div>
      </div>
    </div>
  );
};

/**
 * Responsive application shell shared by the learner and admin areas.
 *  - desktop (lg+): full sidebar
 *  - tablet (md):   icon rail, labels in tooltips
 *  - phone:         top bar + bottom tab bar, "More" opens a draggable menu sheet
 * Every page except the section home gets a round back button in the top bar.
 */
const PortalShell = ({ groups, tabs, brandSubtitle, homePath, topbar, footer, children }: Props) => {
  const { pathname } = useLocation();
  const { mode } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => { setMoreOpen(false); }, [pathname]);
  // A new page always starts at the top
  useEffect(() => { mainRef.current?.scrollTo({ top: 0, behavior: "auto" }); }, [pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const tabActive = tabs.some((t) => isActiveItem(t, pathname));
  const atHome = pathname === homePath;
  const current = groups.flatMap((g) => g.items)
    .filter((i) => isActiveItem(i, pathname))
    .sort((a, b) => b.path.length - a.path.length)[0];

  return (
    <div data-mode={mode} className="portal flex h-[100dvh] overflow-hidden bg-background text-foreground">
      {/* ── Sidebar: rail on tablet, full on desktop ───────────────────── */}
      <aside
        className="hidden md:flex md:w-[72px] lg:w-[260px] shrink-0 flex-col border-r"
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
                <p className="hidden lg:flex items-center gap-2 px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40">
                  <span className="h-px w-3 bg-[#c8a65a]/70" />{g.title}
                </p>
              )}
              {g.title && gi > 0 && <div className="lg:hidden mx-3 mb-2 h-px bg-white/10" />}
              <ul className="space-y-1">
                {g.items.map((item) => {
                  const active = isActiveItem(item, pathname);
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        title={item.label}
                        aria-current={active ? "page" : undefined}
                        className={`portal-nav-item relative flex items-center gap-3 h-11 px-3 justify-center lg:justify-start text-sm transition-all ${
                          active ? "bg-gradient-to-r from-[#c8a65a]/25 to-white/5 text-white font-medium shadow-[inset_0_0_0_1px_rgba(200,166,90,.35)]" : "text-white/65 hover:text-white hover:bg-white/10"
                        }`}
                      >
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
        <header className="portal-topbar h-14 shrink-0 border-b border-border flex items-center gap-2.5 px-3 sm:px-5 z-20">
          {!atHome && <BackButton fallback={homePath} />}
          {/* Phone: logo on the home page, page title elsewhere */}
          {atHome ? (
            <Link to={homePath} className="md:hidden flex items-center" aria-label="Home">
              <img src={htbLogo} alt="HTB Academy" className="h-8 w-auto object-contain" />
            </Link>
          ) : (
            <p className="md:hidden font-serif text-lg truncate min-w-0">{current?.label ?? ""}</p>
          )}
          {topbar}
        </header>

        <main ref={mainRef} className="flex-1 overflow-y-auto overflow-x-hidden pb-24 md:pb-0 [scrollbar-gutter:stable]">
          <div key={pathname} className="animate-in fade-in-0 slide-in-from-bottom-1 duration-300">{children}</div>
        </main>
      </div>

      <ScrollButton target={mainRef as React.RefObject<HTMLElement>} watch={pathname} />

      {/* ── Phone tab bar ──────────────────────────────────────────────── */}
      <nav className="portal-tabbar md:hidden fixed bottom-0 inset-x-0 z-40" aria-label="Quick navigation">
        <ul className="grid grid-cols-5 px-1">
          {tabs.slice(0, 4).map((t) => {
            const active = isActiveItem(t, pathname);
            return (
              <li key={t.path}>
                <Link to={t.path} aria-current={active ? "page" : undefined}
                  className={`portal-tab flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] ${active ? "text-[#e2c77e] font-medium" : "text-white/60"}`}>
                  <span className="portal-tab-pill relative flex items-center justify-center w-14 h-8">
                    <t.icon size={21} strokeWidth={active ? 2.2 : 1.7} />
                    {t.badge ? <span className="absolute top-1 right-3 w-2 h-2 rounded-full bg-red-500" /> : null}
                  </span>
                  <span className="truncate max-w-full px-1">{t.label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen}
              className={`portal-tab ${!tabActive ? "is-open" : ""} w-full flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] ${!tabActive ? "text-[#e2c77e] font-medium" : "text-white/60"}`}>
              <span className="portal-tab-pill flex items-center justify-center w-14 h-8"><MoreHorizontal size={21} /></span>
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      {moreOpen && <MenuSheet groups={groups} pathname={pathname} footer={footer("light")} onClose={() => setMoreOpen(false)} />}
    </div>
  );
};

export default PortalShell;
