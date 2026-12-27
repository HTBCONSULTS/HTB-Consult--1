import { useState, useMemo, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock, ArrowRight, BookOpen, ArrowDownAZ, ArrowUpAZ, Hash, Lock, X, Bell,
  GraduationCap, CreditCard, ChevronRight, ArrowLeft, Brain, Users, Target,
  Building2, Search, RefreshCw, Layers, ChevronDown, BarChart3,
  Video, Award, FileText, CheckCircle2, CalendarDays, UserCheck, Shield,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Layout from "@/components/Layout";
import { fadeUp } from "@/lib/animations";
import { programmeRegisterHref } from "@/lib/programmes";
import { useCourses } from "@/hooks/use-courses";
import { useEnrollments } from "@/hooks/use-enrollments";
import { useAuth } from "@/contexts/AuthContext";
import RegisterInterestDialog from "@/components/RegisterInterestDialog";
import { breadcrumbSchema, courseListSchema, SEO_PAGES, SITE_ORIGIN, setSeoMetadata } from "@/lib/seo";
import "./LandingV2.css";

/* ── Category folder metadata (6 official pathways) ── */
import { FOLDERS } from "@/lib/pathways";
import {
  EMPTY_FILTERS, LEVELS, applyFilters, facetCounts, hasActiveFilters, sortCourses,
  type CatalogueFilters, type SortKey,
} from "@/lib/catalogue";
export { FOLDERS } from "@/lib/pathways";


type SortOption = SortKey;

/* ── Programme info panel rendered inside an open folder ── */
type FoundationProgramme = {
  type: "foundation";
  badge: string;
  subtitle: string;
  phases: { title: string; intro: string; items: string[] }[];
};
type LiveProgramme = {
  type: "live";
  badge: string;
  subtitle: string;
  learn: string[];
  delivery: string[];
  who: string[];
  cohortSub: string;
  cta: string;
};
type Programme = FoundationProgramme | LiveProgramme;

const DELIVERY_ICONS: Record<string, React.ElementType> = {
  "Live Zoom Sessions": Video,
  "Practical Workshops": Target,
  "Interactive Group Discussions": Users,
  "Practical Course Resources": FileText,
  "Certificate of Completion": Award,
};

function ProgrammePanel({ programme, accent, accentText, registrationHref }: { programme: Programme; accent: string; accentText: string; registrationHref: string }) {
  const accentSurface = { backgroundColor: `color-mix(in srgb, ${accent} 10%, white)`, borderColor: accent };
  const accentBadge = { backgroundColor: `color-mix(in srgb, ${accent} 12%, white)`, borderColor: accent, color: accent };

  if (programme.type === "foundation") {
    return (
      <div className="htb20-programme-panel mb-8 rounded-2xl border border-gray-100 bg-gray-50/60 overflow-hidden">
        {/* Header */}
        <div className={`px-6 pt-6 pb-5 border-b border-gray-100`}>
          <span className="inline-block text-[10px] font-semibold tracking-widest uppercase px-2.5 py-1 rounded-full mb-3 border" style={accentBadge}>
            {programme.badge}
          </span>
          <p className="text-sm text-gray-600 leading-relaxed max-w-3xl">{programme.subtitle}</p>
        </div>

        {/* Phases */}
        <div className="p-6">
          <p className="text-xs font-semibold tracking-widest uppercase text-gray-400 mb-4">Programme Structure</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {programme.phases.map((phase, pi) => (
              <div key={pi} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                <div className="flex items-center gap-2.5 mb-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0`}
                    style={{ background: pi === 0 ? "hsl(30 100% 46%)" : "hsl(163 60% 35%)" }}>
                    {pi + 1}
                  </div>
                  <h4 className="text-sm font-semibold text-gray-800">{phase.title}</h4>
                </div>
                <p className="text-xs text-gray-500 mb-3">{phase.intro}</p>
                <ul className="space-y-1.5">
                  {phase.items.map((item, ii) => (
                    <li key={ii} className="flex items-start gap-2 text-xs text-gray-600">
                      <CheckCircle2 size={12} className={`mt-0.5 shrink-0 ${accentText}`} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-5 flex justify-start">
            <Link
              to={registrationHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors shadow-sm"
            >
              Register interest <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="htb20-programme-panel mb-8 rounded-2xl border border-gray-100 bg-gray-50/60 overflow-hidden">
      {/* Header */}
      <div className="px-6 pt-6 pb-5 border-b border-gray-100">
        <span className="inline-block text-[10px] font-semibold tracking-widest uppercase px-2.5 py-1 rounded-full mb-3 border" style={accentBadge}>
          {programme.badge}
        </span>
        <p className="text-sm text-gray-600 leading-relaxed max-w-3xl">{programme.subtitle}</p>
      </div>

      {/* Three-column grid */}
      <div className="htb20-programme-columns grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-gray-100">
        {/* What You'll Learn */}
        <div className="p-5">
          <p className="text-[10px] font-semibold tracking-widest uppercase text-gray-400 mb-3">What You'll Learn</p>
          <ul className="space-y-1.5">
            {programme.learn.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
                <CheckCircle2 size={12} className={`mt-0.5 shrink-0 ${accentText}`} />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Delivery Format */}
        <div className="p-5">
          <p className="text-[10px] font-semibold tracking-widest uppercase text-gray-400 mb-3">Delivery Format</p>
          <ul className="space-y-2">
            {programme.delivery.map((item, i) => {
              const Icon = DELIVERY_ICONS[item] ?? CheckCircle2;
              return (
                <li key={i} className="flex items-center gap-2 text-xs text-gray-600">
                  <Icon size={13} className={`shrink-0 ${accentText}`} />
                  {item}
                </li>
              );
            })}
          </ul>

          {/* Next Cohort */}
          <div className="mt-5 rounded-xl p-3.5 border htb20-cohort-callout" style={accentSurface}>
            <div className="flex items-center gap-1.5 mb-1">
              <CalendarDays size={12} className={accentText} />
              <p className="text-[10px] font-semibold tracking-widest uppercase text-gray-500">Next Cohort</p>
            </div>
            <p className="text-xs font-semibold mb-1" style={{ color: accent }}>Live Cohort Launching Soon</p>
            <p className="text-[11px] text-gray-500 leading-relaxed">{programme.cohortSub}</p>
          </div>
        </div>

        {/* Who Is This For */}
        <div className="p-5">
          <p className="text-[10px] font-semibold tracking-widest uppercase text-gray-400 mb-3">Who Is This For?</p>
          <ul className="space-y-1.5 mb-5">
            {programme.who.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
                <UserCheck size={12} className={`mt-0.5 shrink-0 ${accentText}`} />
                {item}
              </li>
            ))}
          </ul>
          <div className="border-t border-gray-100 pt-4 space-y-3">
            <p className="text-[11px] text-gray-500 italic leading-relaxed">{programme.cta}</p>
            <Link
              to={registrationHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors shadow-sm"
            >
              Register interest <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

const LEVEL_COLORS: Record<string, string> = {
  Beginner: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  Intermediate: "bg-blue-500/15 text-blue-400 border-blue-500/25",
  Advanced: "bg-purple-500/15 text-purple-400 border-purple-500/25",
};

const SORT_LABELS: Record<SortOption, string> = {
  numeric: "Numeric (1, 2, 3…)",
  az: "A → Z",
  za: "Z → A",
  newest: "Newest first",
  price_low: "Price: low to high",
  price_high: "Price: high to low",
};

/* ═══════════════════════════════════════════════════════ */

const Courses = () => {
  const { user } = useAuth();
  const { data: courses, isLoading } = useCourses();
  const { data: enrollmentsData } = useEnrollments();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>("numeric");
  const [filters, setFilters] = useState<CatalogueFilters>(EMPTY_FILTERS);
  const [lockedCourse, setLockedCourse] = useState<{ title: string; category: string } | null>(null);
  const [interestOpen, setInterestOpen] = useState(false);
  const [interestArea, setInterestArea] = useState("");
  const openInterest = (label = "") => { setInterestArea(label); setInterestOpen(true); };

  // Support ?category= deep-link
  useEffect(() => {
    const cat = searchParams.get("category");
    const search = searchParams.get("search");
    if (cat) {
      const match = FOLDERS.find(
        (f) => f.key.toLowerCase() === cat.toLowerCase() || f.label.toLowerCase() === cat.toLowerCase() || f.aliases?.some((alias) => alias.toLowerCase() === cat.toLowerCase())
      );
      if (match) setSelectedFolder(match.key);
    }
    if (search) setSearchQuery(search);
  }, [searchParams]);

  const enrolledIds = useMemo(
    () => new Set((enrollmentsData || []).map((e: any) => e.course_id)),
    [enrollmentsData]
  );

  // Count courses per folder key
  const folderCounts = useMemo(() => {
    if (!courses) return {} as Record<string, number>;
    const counts: Record<string, number> = {};
    FOLDERS.forEach((f) => {
      counts[f.key] = courses.filter((course) => course.category === f.key || f.aliases?.includes(course.category)).length;
    });
    return counts;
  }, [courses]);

  // Courses to show in the open folder (or global search)
  const facets = useMemo(() => {
    const inScope = (courses ?? []).filter((c) => {
      if (!selectedFolder) return true;
      const pathway = FOLDERS.find((folder) => folder.key === selectedFolder);
      return c.category === selectedFolder || pathway?.aliases?.includes(c.category);
    });
    return facetCounts(inScope);
  }, [courses, selectedFolder]);

  const filteredCourses = useMemo(() => {
    if (!courses) return [];
    const selectedPathway = FOLDERS.find((folder) => folder.key === selectedFolder);
    let base = selectedFolder
      ? courses.filter((c) => c.category === selectedFolder || selectedPathway?.aliases?.includes(c.category))
      : courses;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      base = base.filter((c) =>
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        (c.tags || []).some((t: string) => t.toLowerCase().includes(q))
      );
    }
    return sortCourses(applyFilters(base, filters), sortBy);
  }, [courses, selectedFolder, searchQuery, sortBy, filters]);

  useEffect(() => {
    if (!courses) return;
    const listSchema = courseListSchema(filteredCourses);
    const page = SEO_PAGES["/courses"];
    setSeoMetadata({
      ...page,
      pathname: "/courses",
      schemas: [
        breadcrumbSchema([
          { name: "Home", url: SITE_ORIGIN },
          { name: page.h1, url: `${SITE_ORIGIN}/courses` },
        ]),
        ...(listSchema ? [listSchema] : []),
      ],
    });
  }, [courses, filteredCourses]);

  const activeFolderMeta = selectedFolder
    ? FOLDERS.find((f) => f.key === selectedFolder)
    : null;

  // When user is searching from folder view, show results across all
  const isSearching = searchQuery.trim().length > 0;
  const showCourseGrid = selectedFolder !== null || isSearching;

  const openFolder = (key: string) => {
    setSelectedFolder(key);
    setSearchQuery("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeFolder = () => {
    setSelectedFolder(null);
    setSearchQuery("");
  };

  return (
    <Layout>
      <div className="htb20-landing-page">

      {/* ── Hero Header ─────────────────────────────────────── */}
      <section className="relative py-20 lg:py-28 overflow-hidden -mt-[72px] pt-[140px] lg:pt-[160px]">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1280&q=72&auto=format&fit=crop"
            srcSet="https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=768&q=72&auto=format&fit=crop 768w, https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1280&q=72&auto=format&fit=crop 1280w"
            sizes="100vw"
            alt=""
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 " style={{ background: "hsl(var(--hero-overlay) / 0.5)" }} />
          <div className="absolute inset-0" style={{ background: "linear-gradient(to right, hsl(var(--hero-gradient-from) / 0.9), hsl(var(--hero-gradient-from) / 0.6) 60%, hsl(var(--hero-gradient-from) / 0.3))" }} />
          <div className="absolute inset-0 grid-pattern opacity-20" />
        </div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] rounded-full bg-primary/6 blur-[100px]" />

        <div className="container mx-auto px-4 lg:px-8 relative z-10">
          <motion.div initial="hidden" animate="visible">
            <motion.div variants={fadeUp} custom={0} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass border border-primary/30 mb-4 backdrop-blur-md">
              <GraduationCap size={13} className="text-primary" />
              <span className="text-primary font-semibold tracking-[0.2em] uppercase text-xs">HTB Academy</span>
            </motion.div>
            <motion.h1 variants={fadeUp} custom={1} className="text-4xl md:text-5xl lg:text-6xl font-serif font-normal text-white mb-4 text-shadow-lg leading-[1.08] tracking-display">
              Practical Training for <em className="text-gradient-gold not-italic">Professional Growth</em>
            </motion.h1>
            <motion.p variants={fadeUp} custom={2} className="text-lg text-white/85 max-w-2xl leading-relaxed text-shadow">
              Practical skills training across six disciplines: business analysis, cybersecurity, agile and project delivery, AI, leadership, and process improvement and change.
            </motion.p>
            {!isLoading && courses && (
              <motion.div variants={fadeUp} custom={3} className="flex items-center gap-2 mt-5">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass border border-white/15 backdrop-blur-md">
                  <BookOpen size={13} className="text-white/70" />
                  <span className="text-xs text-white/85">{courses.length > 0 ? `${courses.length} course${courses.length === 1 ? "" : "s"} available now · other programmes upcoming` : `${FOLDERS.length} programmes upcoming for 2027 · register your interest`}</span>
                </div>
              </motion.div>
            )}
          </motion.div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-background to-transparent" />
      </section>

      {/* ── Main Content Area ────────────────────────────────── */}
      <section className="py-12 lg:py-16 relative bg-white min-h-[50vh]">
        <div className="container mx-auto px-4 lg:px-8 relative z-10">

          <AnimatePresence mode="wait">

            {/* ════════════════════════════════
                FOLDER GRID VIEW (default)
            ════════════════════════════════ */}
            {!showCourseGrid && (
              <motion.div
                key="folders"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                {/* Global search */}
                <div className="relative max-w-lg mb-10">
                  <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search across all pathways…"
                    className="w-full pl-11 pr-4 py-3 bg-gray-100 border border-gray-200 rounded-xl text-sm placeholder:text-gray-400 text-gray-800 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/40 transition-all"
                  />
                </div>

                {/* Flagship programmes heading */}
                <div className="text-center mb-10">
                  <p className="text-xs font-bold uppercase tracking-[0.24em] text-primary mb-3">Our Six Disciplines</p>
                  <h2 className="text-2xl md:text-3xl lg:text-4xl font-semibold text-slate-900 leading-tight">
                    Build Skills. Create Impact. Grow Your Career.
                  </h2>
                  <p className="mt-3 text-sm md:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
                    Courses marked “Available now” can be joined today. Programmes marked “Upcoming” are being prepared for 2027: register your interest and we will contact you when dates are confirmed.
                  </p>
                </div>

                {/* Folder card grid */}
                {isLoading ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-64 w-full rounded-2xl" />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {FOLDERS.map((folder, i) => {
                      const Icon = folder.icon;
                      const count = folderCounts[folder.key] ?? 0;
                      return (
                        <motion.div
                          key={folder.key}
                          initial="hidden"
                          whileInView="visible"
                          viewport={{ once: true }}
                          variants={fadeUp}
                          custom={i}
                        >
                          <button
                            onClick={() => openFolder(folder.key)}
                            className={`w-full text-left pathway-card-${folder.tone} ${folder.surface} rounded-2xl border ${folder.borderIdle} ${folder.borderHover} ${folder.glow} overflow-hidden h-full flex flex-col transition-all duration-300 group card-lift`}
                          >
                            {/* Coloured accent strip */}
                            <div className="h-0.5 w-full" style={{ background: folder.accent }} />

                            <div className="p-6 md:p-7 flex-1 grid grid-cols-[3rem_minmax(0,1fr)] gap-x-4 gap-y-5">
                              <div className={`w-12 h-12 rounded-xl ${folder.iconBg} flex items-center justify-center shrink-0`}>
                                <Icon size={22} className={folder.iconColor} />
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-2">
                                  <Badge variant="outline" className={`text-[10px] border ${folder.tagCls} shrink-0`}>
                                    {folder.tag}
                                  </Badge>
                                  {count > 0
                                    ? <span className="text-[11px] font-semibold px-2 py-0.5 border border-emerald-600/40 text-emerald-800 bg-emerald-50">Available now · {count} {count === 1 ? "course" : "courses"}</span>
                                    : <span className="text-[11px] font-semibold px-2 py-0.5 border border-amber-700/40 text-amber-900 bg-amber-50">Upcoming programme</span>}
                                </div>
                                <h3 className="text-lg md:text-xl font-semibold text-slate-900 leading-snug mb-2 group-hover:text-slate-700 transition-colors">
                                  {folder.label}
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed">
                                  {folder.description}
                                </p>
                              </div>

                              <div className="col-span-2 flex items-start gap-3 border-t border-slate-200/80 pt-4">
                                <Users size={18} className="text-slate-700 mt-0.5 shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-slate-800 mb-0.5">Ideal for</p>
                                  <p className="text-sm text-slate-600 leading-relaxed">{folder.audience}</p>
                                </div>
                                <span className={`w-9 h-9 rounded-full ${folder.iconBg} ${folder.iconColor} flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform`}>
                                  <ChevronRight size={17} />
                                </span>
                              </div>
                            </div>
                          </button>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {/* ════════════════════════════════
                COURSE LIST VIEW (inside a folder, or global search)
            ════════════════════════════════ */}
            {showCourseGrid && (
              <motion.div
                key="courses"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                {/* Top bar: breadcrumb + search + sort */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-8">

                  {/* Back + breadcrumb */}
                  <button
                    onClick={closeFolder}
                    className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition-colors shrink-0 group"
                  >
                    <div className="w-7 h-7 rounded-lg border border-gray-200 flex items-center justify-center group-hover:border-primary/40 transition-colors">
                      <ArrowLeft size={13} />
                    </div>
                    {isSearching && !selectedFolder ? (
                      <span>All Pathways</span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        All Pathways
                        <ChevronRight size={12} className="text-gray-300" />
                        <span className="text-gray-700">{activeFolderMeta?.label}</span>
                      </span>
                    )}
                  </button>

                  <div className="flex-1 flex items-center gap-2 sm:justify-end">
                    {/* Inline search */}
                    <div className="relative flex-1 sm:max-w-xs">
                      <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search…"
                        className="w-full pl-8 pr-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-xs placeholder:text-gray-400 text-gray-800 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary/35 transition-all"
                      />
                    </div>

                    {/* Sort */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-gray-100 border border-gray-200 text-gray-500 hover:text-gray-900 hover:border-primary/30 transition-all whitespace-nowrap shrink-0">
                          {sortBy === "numeric" && <Hash size={12} />}
                          {sortBy === "az" && <ArrowDownAZ size={12} />}
                          {sortBy === "za" && <ArrowUpAZ size={12} />}
                          {sortBy === "newest" && <CalendarDays size={12} />}
                          {(sortBy === "price_low" || sortBy === "price_high") && <CreditCard size={12} />}
                          <span className="hidden sm:inline">{SORT_LABELS[sortBy]}</span>
                          <ChevronDown size={11} />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuRadioGroup value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                          <DropdownMenuRadioItem value="numeric" className="text-xs gap-2"><Hash size={12} /> Numeric</DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="az" className="text-xs gap-2"><ArrowDownAZ size={12} /> A → Z</DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="za" className="text-xs gap-2"><ArrowUpAZ size={12} /> Z → A</DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="newest" className="text-xs gap-2"><CalendarDays size={12} /> Newest first</DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="price_low" className="text-xs gap-2"><CreditCard size={12} /> Price: low to high</DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="price_high" className="text-xs gap-2"><CreditCard size={12} /> Price: high to low</DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2 mb-6" role="group" aria-label="Filter courses">
                  {[
                    ...LEVELS.filter((l) => facets.levels[l] > 0).map((l) => ({
                      id: `level-${l}`, label: l, count: facets.levels[l], active: filters.level === l,
                      toggle: () => setFilters((f) => ({ ...f, level: f.level === l ? null : l })),
                    })),
                    ...(facets.live > 0 ? [{ id: "fmt-live", label: "Live", count: facets.live, active: filters.format === "live",
                      toggle: () => setFilters((f) => ({ ...f, format: f.format === "live" ? null : "live" })) }] : []),
                    ...(facets.selfPaced > 0 ? [{ id: "fmt-self", label: "Self-paced", count: facets.selfPaced, active: filters.format === "self-paced",
                      toggle: () => setFilters((f) => ({ ...f, format: f.format === "self-paced" ? null : "self-paced" })) }] : []),
                    ...(facets.free > 0 ? [{ id: "price-free", label: "Free", count: facets.free, active: filters.price === "free",
                      toggle: () => setFilters((f) => ({ ...f, price: f.price === "free" ? null : "free" })) }] : []),
                    ...(facets.paid > 0 ? [{ id: "price-paid", label: "Paid", count: facets.paid, active: filters.price === "paid",
                      toggle: () => setFilters((f) => ({ ...f, price: f.price === "paid" ? null : "paid" })) }] : []),
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={chip.toggle}
                      aria-pressed={chip.active}
                      className={`px-3 py-1.5 text-xs font-medium border transition-all ${
                        chip.active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-gray-100 text-gray-600 border-gray-200 hover:border-primary/40 hover:text-gray-900"
                      }`}
                    >
                      {chip.label} <span className="opacity-60">({chip.count})</span>
                    </button>
                  ))}
                  {hasActiveFilters(filters) && (
                    <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="px-2 py-1.5 text-xs text-gray-500 underline hover:text-gray-900">
                      Clear filters
                    </button>
                  )}
                  <span className="ml-auto text-xs text-gray-500" aria-live="polite">
                    {filteredCourses.length} course{filteredCourses.length !== 1 ? "s" : ""}
                  </span>
                </div>

                {/* Folder heading (when inside a specific folder) */}
                {activeFolderMeta && !isSearching && (
                  <>
                    <div className="flex items-center gap-3 mb-6">
                      <div className={`w-10 h-10 rounded-xl ${activeFolderMeta.iconBg} flex items-center justify-center`}>
                        <activeFolderMeta.icon size={18} className={activeFolderMeta.iconColor} />
                      </div>
                      <div>
                        <h2 className="text-xl font-semibold text-gray-900 leading-tight">{activeFolderMeta.label}</h2>
                        <p className="text-xs text-gray-500 mt-0.5">{activeFolderMeta.description}</p>
                      </div>
                    </div>
                    {activeFolderMeta.programme && (
                      <ProgrammePanel
                        programme={activeFolderMeta.programme}
                        accent={activeFolderMeta.accent}
                        accentText={activeFolderMeta.iconColor}
                        registrationHref={programmeRegisterHref(activeFolderMeta.key)}
                      />
                    )}
                  </>
                )}

                {isSearching && (
                  <div className="mb-6">
                    <h2 className="text-lg font-semibold text-gray-800">
                      {filteredCourses.length} result{filteredCourses.length !== 1 ? "s" : ""} for &ldquo;{searchQuery}&rdquo;
                    </h2>
                  </div>
                )}

                {/* Empty state */}
                {!isLoading && filteredCourses.length === 0 && (
                  <div className="text-center py-14 px-4 max-w-xl mx-auto border border-slate-200 bg-slate-50">
                    <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto mb-4">
                      <CalendarDays size={26} className="text-primary" />
                    </div>
                    {isSearching ? (
                      <>
                        <p className="font-semibold text-slate-900 mb-2">No courses match your search.</p>
                        <p className="text-sm text-slate-600 mb-4">Try another word, or register your interest and tell us what you are looking for.</p>
                        <div className="flex flex-wrap gap-3 justify-center">
                          <button type="button" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold" style={{ background: "#c8a65a", color: "#10233c" }} onClick={() => openInterest("")}>Register interest</button>
                          <button onClick={closeFolder} className="text-primary text-sm hover:underline">← Back to all pathways</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-800 mb-2">Upcoming programme</p>
                        <p className="font-semibold text-slate-900 mb-2">{activeFolderMeta?.label ?? "This programme"} is being prepared for 2027.</p>
                        <p className="text-sm text-slate-600 mb-5">No courses are open for enrolment yet. Register your interest and we will contact you when dates, session times and fees are confirmed. Registering interest does not secure a place.</p>
                        <div className="flex flex-wrap gap-3 justify-center">
                          <button type="button" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold" style={{ background: "#c8a65a", color: "#10233c" }} onClick={() => openInterest(activeFolderMeta?.label ?? "")}>Register interest <ArrowRight size={14} /></button>
                          <Link to="/training-calendar" className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border" style={{ borderColor: "#142d4e", color: "#142d4e" }}>View training calendar</Link>
                        </div>
                        <button onClick={closeFolder} className="text-primary text-sm hover:underline mt-5">← Back to all pathways</button>
                      </>
                    )}
                  </div>
                )}

                {/* Course grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {isLoading
                    ? Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="bg-card rounded-xl border border-white/8 overflow-hidden">
                          <Skeleton className="h-44 w-full rounded-none" />
                          <div className="p-5 space-y-3">
                            <Skeleton className="h-5 w-24" />
                            <Skeleton className="h-6 w-full" />
                            <Skeleton className="h-16 w-full" />
                          </div>
                        </div>
                      ))
                    : filteredCourses.map((course, i) => {
                        const isLocked = !!course.is_locked;
                        const pathwayTone = FOLDERS.find((folder) => folder.key === course.category || folder.aliases.includes(course.category))?.tone;
                        return (
                          <motion.div
                            key={course.id}
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            custom={i % 6}
                            variants={fadeUp}
                            className="card-lift"
                          >
                            <div className={`pathway-card-${pathwayTone ?? "default"} bg-card rounded-xl border overflow-hidden h-full flex flex-col transition-all duration-300 ${isLocked ? "border-border/40 opacity-75" : "border-border hover:border-primary/40 hover:shadow-[0_20px_60px_-15px_rgba(234,119,0,0.25)]"}`}>
                              {/* Thumbnail */}
                              <div className="h-44 bg-muted overflow-hidden shrink-0 relative">
                                {(course as any).thumbnail_url ? (
                                  <img
                                    src={(course as any).thumbnail_url}
                                    alt={course.title}
                                    loading="lazy"
                                    decoding="async"
                                    className={`w-full h-full object-cover transition-transform duration-700 ${isLocked ? "grayscale" : "hover:scale-105"}`}
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                                    <BookOpen size={36} className="text-primary/30" />
                                  </div>
                                )}
                                <div className="absolute inset-0" style={{ background: "linear-gradient(to top, hsl(var(--hero-overlay) / 0.6), transparent)" }} />
                                {isLocked && (
                                  <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2">
                                    <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                                      <Lock size={22} className="text-amber-400" />
                                    </div>
                                    <span className="text-xs font-semibold text-amber-300 tracking-wide uppercase">Locked</span>
                                  </div>
                                )}
                              </div>

                              <div className="p-5 flex-1 flex flex-col">
                                <div className="flex items-center gap-2 mb-3 flex-wrap">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary/15 text-primary border border-primary/20">{course.category}</span>
                                  {(course as any).skill_level && (
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] border ${LEVEL_COLORS[(course as any).skill_level] || ""}`}>
                                      {(course as any).skill_level}
                                    </span>
                                  )}
                                  {(course as any).course_type === "live" && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/10 text-red-400 border border-red-500/20">🔴 Live</span>
                                  )}
                                  {isLocked && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1">
                                      <Lock size={9} /> Locked
                                    </span>
                                  )}
                                </div>
                                <h3 className="font-serif text-lg font-normal text-foreground mb-2 leading-snug">{course.title}</h3>
                                <p className="text-xs text-foreground/40 leading-relaxed mb-4 line-clamp-3 flex-1">{course.description}</p>
                                <div className="flex items-center gap-4 text-xs text-foreground/35">
                                  <span className="flex items-center gap-1"><Clock size={12} /> {course.total_duration}</span>
                                  {course.delivery_method && <span className="truncate">{course.delivery_method}</span>}
                                  {course.reference && <span className="ml-auto font-mono text-[10px] tracking-wide">{course.reference}</span>}
                                </div>
                                <div className="flex flex-wrap gap-1 mt-3">
                                  {(course.tags || []).slice(0, 3).map((t: string) => (
                                    <span key={t} className="px-1.5 py-0.5 rounded text-[10px] bg-foreground/5 text-foreground/35 border border-border">{t}</span>
                                  ))}
                                </div>
                              </div>

                              <div className="p-5 pt-0 flex items-center justify-between">
                                <span className="text-xs font-medium text-gray-700">
                                  {Number(course.price) > 0 ? `£${Number(course.price).toLocaleString()}` : "Free"}
                                  {course.price_ngn != null && Number(course.price_ngn) > 0 && (
                                    <span className="ml-2 text-gray-500">₦{Number(course.price_ngn).toLocaleString()}</span>
                                  )}
                                </span>
                                {isLocked && !enrolledIds.has(course.id) ? (
                                  (course as any).price > 0 ? (
                                    <Button size="sm" asChild className="bg-gradient-gold hover:opacity-90 text-xs gap-1.5 btn-shimmer">
                                      <Link to={programmeRegisterHref(course.category)}>Register Now <ArrowRight size={12} /></Link>
                                    </Button>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="text-xs gap-1.5 border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                                      onClick={() => setLockedCourse({ title: course.title, category: course.category })}
                                    >
                                      <Lock size={12} /> Locked
                                    </Button>
                                  )
                                ) : (
                                  <Button size="sm" asChild className="bg-gradient-gold hover:opacity-90 text-xs gap-1 btn-shimmer">
                                    <Link to={`/course/${course.id}`}>View Course <ArrowRight size={13} /></Link>
                                  </Button>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </section>

      {/* ── Locked Course Modal ────────────────────────────── */}
      <AnimatePresence>
        {lockedCourse && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setLockedCourse(null)} />
            <motion.div
              className="relative glass-dark border border-amber-500/25 rounded-2xl shadow-2xl max-w-md w-full p-8 text-center glow-gold"
              initial={{ scale: 0.85, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
            >
              <button onClick={() => setLockedCourse(null)} className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors">
                <X size={18} />
              </button>
              <div className="flex justify-center mb-6">
                <div className="relative">
                  <div className="w-20 h-20 rounded-full bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center">
                    <Lock size={36} className="text-amber-400" />
                  </div>
                  <motion.div
                    className="absolute inset-0 rounded-full border-2 border-amber-500/20"
                    animate={{ scale: [1, 1.3, 1], opacity: [0.6, 0, 0.6] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  />
                </div>
              </div>
              <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-400 mb-3">{lockedCourse.category}</Badge>
              <h2 className="text-xl font-serif font-normal text-white mb-2">This Course is Currently Locked</h2>
              <p className="text-sm text-white/50 font-medium mb-1">"{lockedCourse.title}"</p>
              <p className="text-sm text-white/40 leading-relaxed mt-3 mb-6">
                This course has been temporarily locked by an admin. Access will be restored once it is unlocked.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button variant="outline" className="gap-2 border-white/10 text-white/60 hover:text-white text-sm" onClick={() => setLockedCourse(null)}>
                  <Bell size={14} /> Noted, I'll check back
                </Button>
                <Button className="bg-gradient-gold hover:opacity-90 text-sm gap-2 btn-shimmer" onClick={() => setLockedCourse(null)}>
                  <BookOpen size={14} /> Browse Other Courses
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      </div>
      <RegisterInterestDialog open={interestOpen} onOpenChange={setInterestOpen} defaultArea={interestArea} />

    </Layout>
  );
};

export default Courses;
