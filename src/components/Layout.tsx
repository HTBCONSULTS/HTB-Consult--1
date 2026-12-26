import { ReactNode, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import SidebarLayout from "./SidebarLayout";
import Navbar from "./Navbar";
import Footer from "./Footer";
import WhatsAppButton from "./WhatsAppButton";
import ChristmasBadge from "./ChristmasBadge";
import SiteBanner from "./SiteBanner";

const PublicLayout = ({ children }: { children: ReactNode }) => {
  const { pathname, hash } = useLocation();
  // Scroll to in-page anchors (e.g. /#faq) after navigation, once the section has rendered.
  useEffect(() => {
    if (!hash) return;
    const t = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    return () => window.clearTimeout(t);
  }, [pathname, hash]);
  return (
  <div className="min-h-screen flex flex-col bg-background">
    <Navbar />
    <main id="main-content" tabIndex={-1} className="flex-1 pt-[72px] outline-none"><SiteBanner />{children}</main>
    <Footer />
    <WhatsAppButton />
    <ChristmasBadge />
  </div>
  );
};

const Layout = ({ children }: { children: ReactNode }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (user) {
    return (
      <SidebarLayout>
        {children}
      </SidebarLayout>
    );
  }

  return <PublicLayout>{children}</PublicLayout>;
};

export default Layout;
