import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import "./public-shell.css";

type Crumb = { label: string; to?: string };
type Action = { label: string; to?: string; href?: string; onClick?: () => void; variant?: "gold" | "outline"; arrow?: boolean };

export const Btn: React.FC<Action & { small?: boolean }> = ({ label, to, href, onClick, variant = "gold", arrow, small }) => {
  const cls = `pp-btn pp-btn-${variant}${small ? " pp-btn-sm" : ""}`;
  const inner = <>{label}{arrow && <ArrowRight size={15} aria-hidden="true" />}</>;
  if (to) return <Link className={cls} to={to}>{inner}</Link>;
  if (href) return <a className={cls} href={href}>{inner}</a>;
  return <button type="button" className={cls} onClick={onClick}>{inner}</button>;
};

export const PageHero: React.FC<{
  crumbs: Crumb[]; eyebrow: string; title: React.ReactNode; intro: string; actions?: Action[];
  image: string; alt: string; caption: string; captionSub: string;
}> = ({ crumbs, eyebrow, title, intro, actions = [], image, alt, caption, captionSub }) => (
  <section className="pp-hero">
    <div className="pp-wrap pp-hero-inner">
      <div>
        <nav className="pp-breadcrumb" aria-label="Breadcrumb">
          {crumbs.map((c, i) => (
            <React.Fragment key={c.label}>
              {i > 0 && <span aria-hidden="true">/</span>}
              {c.to ? <Link to={c.to}>{c.label}</Link> : <span style={{ margin: 0 }} aria-current="page">{c.label}</span>}
            </React.Fragment>
          ))}
        </nav>
        <span className="pp-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p className="pp-intro">{intro}</p>
        {actions.length > 0 && <div className="pp-actions">{actions.map((a) => <Btn key={a.label} {...a} />)}</div>}
      </div>
      <figure className="pp-photo">
        <img src={image} alt={alt} width="1085" height="722" fetchPriority="high" decoding="async" />
        <figcaption><strong>{caption}</strong><span>{captionSub}</span></figcaption>
      </figure>
    </div>
  </section>
);

export const BenefitStrip: React.FC<{ items: { title: string; text: string }[] }> = ({ items }) => (
  <div className="pp-benefits">
    <div className="pp-wrap pp-benefit-grid">
      {items.map((b) => (
        <div className="pp-benefit" key={b.title}><i aria-hidden="true">✓</i><div><strong>{b.title}</strong><span>{b.text}</span></div></div>
      ))}
    </div>
  </div>
);

export const Section: React.FC<{
  tone?: "white" | "cream" | "navy"; eyebrow?: string; title?: React.ReactNode; intro?: string; center?: boolean; id?: string; children?: React.ReactNode;
}> = ({ tone = "white", eyebrow, title, intro, center, id, children }) => (
  <section id={id} className={`pp-section${tone === "cream" ? " pp-cream" : tone === "navy" ? " pp-navy" : ""}`} style={{ scrollMarginTop: 90 }}>
    <div className={`pp-wrap${center ? " pp-center" : ""}`}>
      {(eyebrow || title) && (
        <div className="pp-head">
          {eyebrow && <span className="pp-eyebrow">{eyebrow}</span>}
          {title && <h2>{title}</h2>}
          {intro && <p>{intro}</p>}
        </div>
      )}
      {children}
    </div>
  </section>
);

export const CtaBand: React.FC<{ title: string; text: string; actions: Action[] }> = ({ title, text, actions }) => (
  <section className="pp-cta">
    <div className="pp-wrap pp-cta-inner">
      <div><h2>{title}</h2><p>{text}</p></div>
      <div className="pp-actions">{actions.map((a) => <Btn key={a.label} {...a} />)}</div>
    </div>
  </section>
);
