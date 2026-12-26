import { ReactNode, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, BookOpen, Users, GraduationCap, FolderOpen,
  ChevronLeft, Shield, UserCog, CalendarDays, Sun, Moon, LogOut, Newspaper, FileText, Award, CreditCard, ClipboardList, ShieldCheck, Mail
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/use-admin";
import PortalShell, { PortalNavGroup } from "@/components/portal/PortalShell";
import { useTheme } from "@/contexts/ThemeContext";

const adminGroups = [
  { title: "Admin", links: [{ icon: LayoutDashboard, label: "Overview", path: "/admin", exact: true }] },
  { title: "Learning", links: [
    { icon: FolderOpen, label: "Categories", path: "/admin/categories" },
    { icon: BookOpen, label: "Courses", path: "/admin/courses" },
    { icon: FileText, label: "Resources", path: "/admin/resources" },
    { icon: Award, label: "Certificates", path: "/admin/certificates" },
  ] },
  { title: "Cybersecurity", links: [
    { icon: ShieldCheck, label: "Bootcamp Course", path: "/admin/cybersecurity-course" },
    { icon: ClipboardList, label: "Programme registrations", path: "/admin/cybersecurity-interests" },
  ] },
  { title: "People", links: [
    { icon: UserCog, label: "Users", path: "/admin/users" },
    { icon: Users, label: "Mentors", path: "/admin/mentors" },
    { icon: CalendarDays, label: "Enrollments", path: "/admin/enrollments" },
    { icon: CalendarDays, label: "Cohorts", path: "/admin/cohorts" },
  ] },
  { title: "Business", links: [
    { icon: CreditCard, label: "Finance", path: "/admin/finance" },
    { icon: Mail, label: "Communications", path: "/admin/communications" },
    { icon: FileText, label: "Site content", path: "/admin/content" },
    { icon: Newspaper, label: "Articles", path: "/admin/articles" },
  ] },
];

const AdminLayout = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const { user, loading: authLoading, signOut } = useAuth();
  const { data: isAdmin, isLoading: adminLoading } = useIsAdmin();
  const { toggleMode, isDark } = useTheme();

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, user, navigate]);

  if (authLoading || adminLoading) {
    return (
      <div data-mode="light" className="portal min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }
  if (!user) return null;
  if (!isAdmin) {
    return (
      <div data-mode="light" className="portal min-h-screen flex items-center justify-center bg-background p-6">
        <div className="text-center space-y-4">
          <Shield size={48} className="mx-auto text-destructive" />
          <h1 className="text-2xl text-foreground">Access denied</h1>
          <p className="text-muted-foreground text-sm">You don't have admin privileges.</p>
          <Link to="/dashboard" className="text-primary hover:underline text-sm">Back to dashboard</Link>
        </div>
      </div>
    );
  }

  const groups: PortalNavGroup[] = adminGroups.map((g) => ({ title: g.title ?? undefined, items: g.links }));
  const tabs = [
    { icon: LayoutDashboard, label: "Overview", path: "/admin", exact: true },
    { icon: BookOpen, label: "Courses", path: "/admin/courses" },
    { icon: UserCog, label: "Users", path: "/admin/users" },
    { icon: CreditCard, label: "Finance", path: "/admin/finance" },
  ];

  const footer = (tone: "dark" | "light") => {
    const dark = tone === "dark";
    const btn = `w-full flex items-center gap-3 h-10 px-3 text-sm ${dark ? "text-white/60 hover:text-white hover:bg-white/5" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`;
    return (
      <div className="space-y-1">
        <p className={`px-3 text-xs truncate ${dark ? "text-white/45" : "text-muted-foreground"}`}>{user.email}</p>
        <Link to="/dashboard" className={btn}><ChevronLeft size={16} /> Back to learner view</Link>
        <button onClick={async () => { await signOut(); navigate("/"); }} className={btn}><LogOut size={16} /> Sign out</button>
      </div>
    );
  };

  const topbar = (
    <>
      <div className="min-w-0 hidden sm:block">
        <p className="text-sm font-semibold leading-tight">HTB Admin</p>
        <p className="text-[11px] text-muted-foreground leading-tight hidden sm:block">Management panel</p>
      </div>
      <div className="ml-auto flex items-center gap-1">
        <button onClick={toggleMode} aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted">
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <Link to="/dashboard" className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 text-sm border border-border hover:bg-muted">
          <ChevronLeft size={14} /> Learner view
        </Link>
      </div>
    </>
  );

  return (
    <PortalShell groups={groups} tabs={tabs} brandSubtitle="Admin" homePath="/admin" topbar={topbar} footer={footer}>
      <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto">{children}</div>
    </PortalShell>
  );
};

export default AdminLayout;
