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

/** Heights the menu sheet can rest at. It can also be left anywhere in between. */
const sheetLimits = () => {
  const vh = window.innerHeight;
  return { full: Math.round(vh * 0.88), half: Math.round(vh * 0.52), min: 190 };
};

/**
 * Menu sheet for phones. It rises from the tab bar: drag the tab bar (or the handle) up to any height and
 * leave it there. Drag it down, or flick it down, and it drops back into the tab bar. Tapping the dimmed
 * area, pressing Escape or choosing a page also closes it.
 */
const MenuSheet = ({ groups, pathname, footer, height, dragging, onClose, handleProps }: {
  groups: PortalNavGroup[]; pathname: string; footer: ReactNode; height: number; dragging: boolean; onClose: () => void;
  handleProps: React.HTMLAttributes<HTMLDivElement>;
}) => {
  const open = height > 0;
  const { half } = sheetLimits();
  return (
    <div className={`md:hidden fixed inset-0 z-50 ${open ? "" : "pointer-events-none invisible"}`} role="dialog" aria-modal={open} aria-label="All sections" aria-hidden={!open}>
      <div className="absolute inset-0 bg-black backdrop-blur-[2px]"
        style={{ opacity: Math.min(1, height / half) * 0.55, transition: dragging ? "none" : "opacity .25s" }} onClick={onClose} />
      <div
        className={`portal-sheet ${dragging ? "is-dragging" : ""} absolute bottom-0 inset-x-0 flex flex-col overflow-hidden bg-card text-card-foreground border-t-2 border-[#c8a65a]`}
        style={{ height }}
      >
        <div className="shrink-0 touch-none select-none cursor-grab" {...handleProps}>
          <div className="flex justify-center pt-3 pb-2"><span className="h-1.5 w-12 rounded-full bg-muted-foreground/40" /></div>
          <div className="flex items-center justify-between px-5 pb-3">
            <p className="font-semibold text-lg">Menu</p>
            <p className="text-[11px] text-muted-foreground">Drag to resize, down to close</p>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-6 space-y-5 border-t border-border pt-4">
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
  const [sheetH, setSheetH] = useState(0);          // visible height of the menu sheet in px; 0 = tucked into the tab bar
  const [dragging, setDragging] = useState(false);
  const sheetRef = useRef(0);
  const drag = useRef<{ y: number; t: number; h0: number; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const mainRef = useRef<HTMLElement>(null);
  const moreOpen = sheetH > 0;
  const setHeight = (h: number) => { sheetRef.current = h; setSheetH(h); };
  const closeSheet = () => setHeight(0);
  const openSheet = () => setHeight(sheetLimits().full);

  const dragProps = (getStart: () => number, tapToToggle: boolean) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      drag.current = { y: e.clientY, t: Date.now(), h0: getStart(), active: false };
      // Follow the pointer on the window so a fast drag can leave the element without losing it
      const move = (ev: PointerEvent) => {
        const d = drag.current; if (!d) return;
        const dy = d.y - ev.clientY;                          // up is positive
        if (!d.active) {
          if (Math.abs(dy) < 8) return;
          d.active = true; setDragging(true);
        }
        setHeight(Math.max(0, Math.min(sheetLimits().full + 30, d.h0 + dy)));
      };
      const end = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
        const d = drag.current; drag.current = null;
        if (!d) return;
        if (!d.active) {
          if (tapToToggle && ev.type === "pointerup") { const l = sheetLimits(); setHeight(sheetRef.current < l.full - 20 ? l.full : l.half); }
          return;
        }
        setDragging(false);
        suppressClick.current = true; window.setTimeout(() => { suppressClick.current = false; }, 60);
        if (ev.type === "pointercancel") return;
        const l = sheetLimits();
        const v = (ev.clientY - d.y) / Math.max(1, Date.now() - d.t);   // px/ms, down is positive
        const h = sheetRef.current;
        if (v > 0.6 || h < 110) setHeight(0);                          // thrown down, or barely lifted: back into the tab bar
        else if (v < -0.6) setHeight(Math.max(h, l.half));             // flicked up
        else setHeight(Math.max(l.min, Math.min(l.full, h)));          // rests wherever it was left
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
    },
  });

  useEffect(() => { setSheetH(0); sheetRef.current = 0; }, [pathname]);
  // A new page always starts at the top
  useEffect(() => { mainRef.current?.scrollTo({ top: 0, behavior: "auto" }); }, [pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeSheet();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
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
      <nav className="portal-tabbar md:hidden fixed bottom-0 inset-x-0 z-40 touch-none select-none" onDragStart={(e) => e.preventDefault()} aria-label="Quick navigation"
        onClickCapture={(e) => { if (suppressClick.current) { e.preventDefault(); e.stopPropagation(); } }}
        {...dragProps(() => 0, false)}>
        <span className="mx-auto mt-1.5 block h-1 w-9 rounded-full bg-white/25" aria-hidden="true" />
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
            <button onClick={openSheet} aria-haspopup="dialog" aria-expanded={moreOpen}
              className={`portal-tab ${!tabActive ? "is-open" : ""} w-full flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] ${!tabActive ? "text-[#e2c77e] font-medium" : "text-white/60"}`}>
              <span className="portal-tab-pill flex items-center justify-center w-14 h-8"><MoreHorizontal size={21} /></span>
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      <MenuSheet groups={groups} pathname={pathname} footer={footer("light")} height={sheetH} dragging={dragging} onClose={closeSheet} handleProps={dragProps(() => sheetRef.current, true)} />
    </div>
  );
};

export default PortalShell;
