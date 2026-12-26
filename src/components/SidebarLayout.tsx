import { ReactNode, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, BookOpen, GraduationCap, Route, FolderOpen, Users, HelpCircle,
  MessageSquare, Settings, Shield, Briefcase, Newspaper, LogOut, Search, Bell,
  Sun, Moon, ChevronDown, User, CreditCard,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useIsAdmin } from "@/hooks/use-admin";
import { useIsMentor } from "@/hooks/use-mentor-access";
import { useUnreadCounts } from "@/hooks/use-unread-counts";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import PortalShell, { PortalNavGroup, PortalNavItem } from "@/components/portal/PortalShell";

const SidebarLayout = ({ children }: { children: ReactNode }) => {
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { toggleMode, isDark } = useTheme();
  const { data: isAdmin } = useIsAdmin();
  const { data: isMentor } = useIsMentor();
  const { data: unread } = useUnreadCounts();

  const handleSignOut = async () => { await signOut(); navigate("/"); };
  const displayName = user?.full_name || user?.email?.split("@")[0] || "User";
  const role = isAdmin ? "Admin" : isMentor ? "Mentor" : "Learner";
  const initials = displayName.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase();

  const messages: PortalNavItem = { icon: MessageSquare, label: "Messages", path: "/messages", badge: unread?.messages ?? 0 };

  const groups: PortalNavGroup[] = [
    { title: "Learn", items: [
      { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard", exact: true },
      { icon: BookOpen, label: "My learning", path: "/my-learning" },
      { icon: GraduationCap, label: "Courses", path: "/courses" },
      { icon: Route, label: "Programmes", path: "/services" },
      { icon: FolderOpen, label: "Resources", path: "/blog" },
    ] },
    { title: "Connect", items: [
      { icon: Users, label: "Mentorship", path: "/mentors" },
      messages,
      { icon: HelpCircle, label: "Support", path: "/contact" },
    ] },
    { title: "Account", items: [
      { icon: CreditCard, label: "Payments", path: "/my-payments" },
      { icon: Settings, label: "Settings", path: "/settings" },
    ] },
    ...(isMentor ? [{ title: "Mentor", items: [
      { icon: Briefcase, label: "Mentor dashboard", path: "/mentor-dashboard" },
      { icon: Newspaper, label: "My articles", path: "/mentor/articles" },
    ] }] : []),
    ...(isAdmin ? [{ title: "Admin", items: [
      { icon: Shield, label: "Admin panel", path: "/admin", exact: false },
    ] }] : []),
  ];

  const tabs: PortalNavItem[] = [
    { icon: LayoutDashboard, label: "Home", path: "/dashboard", exact: true },
    { icon: BookOpen, label: "Learning", path: "/my-learning" },
    { icon: GraduationCap, label: "Courses", path: "/courses" },
    messages,
  ];

  const Avatar = ({ size = 32 }: { size?: number }) => (
    <span style={{ width: size, height: size }}
      className="rounded-full bg-[#c8a65a] text-[#10233c] font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
      {user?.avatar_url ? <img src={user.avatar_url} alt="" className="w-full h-full object-cover" /> : initials}
    </span>
  );

  const footer = (tone: "dark" | "light") => (
    <div className="space-y-2">
      <Link to="/profile" className={`flex items-center gap-3 p-2 ${tone === "dark" ? "hover:bg-white/5" : "hover:bg-muted"}`}>
        <Avatar size={36} />
        <span className="min-w-0">
          <span className={`block text-sm font-medium truncate ${tone === "dark" ? "text-white" : "text-foreground"}`}>{displayName}</span>
          <span className={`block text-xs ${tone === "dark" ? "text-white/50" : "text-muted-foreground"}`}>{role}</span>
        </span>
      </Link>
      <button onClick={handleSignOut}
        className={`w-full flex items-center gap-3 h-10 px-3 text-sm ${tone === "dark" ? "text-white/60 hover:text-white hover:bg-white/5" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}>
        <LogOut size={16} /> Sign out
      </button>
    </div>
  );

  const topbar = (
    <>
      <form
        className="hidden sm:block flex-1 max-w-md md:ml-0"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (search.trim()) { navigate(`/courses?search=${encodeURIComponent(search.trim())}`); setSearch(""); }
        }}
      >
        <label className="flex items-center gap-2 bg-background border border-border px-3 h-9 focus-within:border-[#c8a65a]">
          <Search size={14} className="text-muted-foreground shrink-0" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses" aria-label="Search courses"
            className="bg-transparent text-sm outline-none flex-1 min-w-0 placeholder:text-muted-foreground" />
        </label>
      </form>

      <div className="flex items-center gap-1 ml-auto">
        <Link to="/courses" className="sm:hidden p-2 text-muted-foreground" aria-label="Search courses"><Search size={18} /></Link>
        <button onClick={toggleMode} aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted">
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <Link to="/notifications" className="relative p-2 text-muted-foreground hover:text-foreground hover:bg-muted" aria-label="Notifications">
          <Bell size={18} />
          {(unread?.notifications ?? 0) > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />}
        </Link>
        <span className="w-px h-5 bg-border mx-1" />
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 p-1 hover:bg-muted" aria-label="Account menu">
                <Avatar />
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-sm font-medium max-w-[110px] truncate">{displayName.split(" ")[0]}</span>
                  <span className="block text-[11px] text-muted-foreground">{role}</span>
                </span>
                <ChevronDown size={14} className="hidden md:block text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2 py-1.5">
                <p className="text-sm font-medium truncate">{displayName}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link to="/profile" className="flex items-center gap-2 cursor-pointer"><User size={14} /> Profile</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/settings" className="flex items-center gap-2 cursor-pointer"><Settings size={14} /> Settings</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="text-destructive flex items-center gap-2 cursor-pointer"><LogOut size={14} /> Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </>
  );

  return (
    <PortalShell groups={groups} tabs={tabs} brandSubtitle="Mindset Before Skillset" homePath="/dashboard" topbar={topbar} footer={footer}>
      {children}
    </PortalShell>
  );
};

export default SidebarLayout;
