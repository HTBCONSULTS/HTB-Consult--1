import { useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { useBanners } from "@/hooks/use-site-content";

/** The newest published banner, managed from Admin > Site content. Dismissal lasts for the visit. */
const SiteBanner = () => {
  const { data } = useBanners();
  const [hidden, setHidden] = useState<string | null>(() => { try { return sessionStorage.getItem("htb-banner-dismissed"); } catch { return null; } });
  const banner = data?.[0];
  if (!banner || hidden === banner.id) return null;
  const dismiss = () => { setHidden(banner.id); try { sessionStorage.setItem("htb-banner-dismissed", banner.id); } catch { /* storage unavailable */ } };
  const internal = banner.cta_link.startsWith("/");
  return (
    <div role="region" aria-label="Announcement" className="bg-primary text-primary-foreground">
      <div className="container flex items-center justify-between gap-3 py-2 text-sm">
        <p className="min-w-0"><span className="font-semibold">{banner.title}</span>{banner.body ? <span className="ml-2 opacity-90">{banner.body}</span> : null}
          {banner.cta_label && banner.cta_link ? (internal
            ? <Link to={banner.cta_link} className="ml-3 underline underline-offset-2 font-medium">{banner.cta_label}</Link>
            : <a href={banner.cta_link} className="ml-3 underline underline-offset-2 font-medium" rel="noopener noreferrer">{banner.cta_label}</a>) : null}</p>
        <button onClick={dismiss} aria-label="Dismiss announcement" className="shrink-0 p-1 opacity-80 hover:opacity-100"><X size={16} /></button>
      </div>
    </div>
  );
};

export default SiteBanner;
