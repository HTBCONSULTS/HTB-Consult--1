import htbLogo from "@/assets/htb-logo-gold.webp";
import "./PageLoader.css";

/**
 * Branded page loader: the gold HTB mark inside a pulsing ring, with a thin gold progress bar.
 * It carries no visible text; screen readers still hear "Loading".
 * `inline` fills its container (for use inside a page); the default covers the content area.
 */
const PageLoader = ({ inline = false }: { inline?: boolean }) => (
  <div role="status" aria-live="polite" className={`htb-loader ${inline ? "htb-loader-inline" : ""}`}>
    <span className="htb-loader-bar" aria-hidden="true" />
    <div className="htb-loader-mark" aria-hidden="true">
      <span className="htb-loader-ring" />
      <span className="htb-loader-ring htb-loader-ring-2" />
      <img src={htbLogo} alt="" width={64} height={40} />
    </div>
    <span className="sr-only">Loading</span>
  </div>
);

export default PageLoader;
