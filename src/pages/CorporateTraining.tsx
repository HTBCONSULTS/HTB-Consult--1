import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Building2, CheckCircle2, ClipboardList, GraduationCap, Mail, MonitorPlay, Users } from "lucide-react";
import Layout from "@/components/Layout";
import Reveal from "@/components/Reveal";
import { FOLDERS } from "@/lib/pathways";
import { api } from "@/lib/api";
import "./CorporateTraining.css";

const ORG_TYPES = ["Business", "School", "College or university", "Public sector", "Charity or non-profit", "Other"];
const GROUP_SIZES = ["1 to 10", "11 to 25", "26 to 50", "51 to 100", "More than 100"];
const DELIVERY = ["Live online", "On site at our premises", "Hybrid (online and on site)", "Not sure yet"];
const NOT_SURE = "Not sure yet, I would like advice";

const audiences = [
  { icon: Building2, title: "Businesses", text: "Build team capability in analysis, delivery, security, AI, leadership and change." },
  { icon: GraduationCap, title: "Schools and colleges", text: "Add practical professional skills, digital skills and career-readiness to what students learn." },
  { icon: Users, title: "Other organisations", text: "Public sector bodies, charities and professional groups developing their people." },
];

const steps = [
  { icon: ClipboardList, title: "Tell us what you need", text: "Share your objectives, audience and timeframe using the form below." },
  { icon: Mail, title: "We respond with a proposal", text: "The Academy team contacts you to discuss scope, format, dates and fees." },
  { icon: MonitorPlay, title: "Training is delivered", text: "Live online, on site or hybrid, with practical exercises built around your context." },
];

const empty = { organisation: "", organisationType: "", contactName: "", role: "", email: "", phone: "", disciplines: [] as string[], groupSize: "", delivery: "", location: "", timeframe: "", objectives: "", consent: false, website: "" };

const CorporateTraining = () => {
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const set = (k: keyof typeof empty, v: string | boolean | string[]) => setForm((f) => ({ ...f, [k]: v }));
  const toggle = (d: string) => set("disciplines", form.disciplines.includes(d) ? form.disciplines.filter((x) => x !== d) : [...form.disciplines, d]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    if (form.disciplines.length === 0) { setError("Please choose at least one training area."); setStatus("error"); return; }
    setStatus("sending"); setError("");
    try {
      await api.post("/api/corporate-enquiry", form);
      setStatus("sent");
      setForm(empty);
    } catch (err) {
      setError((err instanceof Error && err.message) || "We couldn't send your enquiry. Please email training@htbconsults.com.");
      setStatus("error");
    }
  };

  return (
    <Layout>
      <div className="htb20-landing-page htb20-corp-page">
        <main id="main">
          <section className="corp-hero">
            <div className="corp-wrap corp-hero-grid">
              <div>
                <Reveal onLoad index={0}><span className="corp-eyebrow">Corporate and institutional training</span></Reveal>
                <Reveal onLoad index={1}><h1>Develop the capability of your people.</h1></Reveal>
                <Reveal onLoad index={2}><p className="corp-lead">HTB Academy designs practical training for businesses, schools, colleges and other organisations across six disciplines, delivered live online, on site or as a blend of both.</p></Reveal>
                <Reveal onLoad index={3} className="corp-actions">
                  <a className="corp-button corp-gold" href="#enquiry">Make a training enquiry <ArrowRight size={16} /></a>
                  <Link className="corp-button corp-outline" to="/courses">Explore the six disciplines</Link>
                </Reveal>
              </div>
              <Reveal onLoad index={2} className="corp-photo"><img src="/photos/workshop.webp" width="900" height="600" fetchPriority="high" decoding="async" alt="A team working together in a planning workshop" /></Reveal>
            </div>
          </section>

          <section className="corp-section">
            <div className="corp-wrap">
              <Reveal className="corp-head"><span className="corp-eyebrow">Who we work with</span><h2>Training built around your organisation.</h2></Reveal>
              <div className="corp-cards">
                {audiences.map((a, i) => <Reveal as="article" index={i} key={a.title} className="corp-card"><a.icon size={22} aria-hidden="true" /><h3>{a.title}</h3><p>{a.text}</p></Reveal>)}
              </div>
            </div>
          </section>

          <section className="corp-section corp-cream">
            <div className="corp-wrap">
              <Reveal className="corp-head"><span className="corp-eyebrow">Training areas</span><h2>Six disciplines, one Academy.</h2><p>Choose one area or combine several into a single programme.</p></Reveal>
              <ul className="corp-areas">
                {FOLDERS.map((f, i) => <Reveal as="li" index={i % 3} key={f.key}><f.icon size={18} aria-hidden="true" /><span><strong>{f.label}</strong>{f.audience}</span></Reveal>)}
              </ul>
            </div>
          </section>

          <section className="corp-section">
            <div className="corp-wrap">
              <Reveal className="corp-head"><span className="corp-eyebrow">How it works</span><h2>From enquiry to delivery.</h2></Reveal>
              <ol className="corp-steps">
                {steps.map((s, i) => <Reveal as="li" index={i} key={s.title}><b>{String(i + 1).padStart(2, "0")}</b><s.icon size={20} aria-hidden="true" /><h3>{s.title}</h3><p>{s.text}</p></Reveal>)}
              </ol>
            </div>
          </section>

          <section className="corp-section corp-cream" id="enquiry">
            <div className="corp-wrap corp-form-wrap">
              <Reveal className="corp-head corp-left"><span className="corp-eyebrow">Training enquiry</span><h2>Tell us what you need.</h2><p>Complete the form and the Academy team will reply with next steps. Sending an enquiry does not commit you to anything. Fees and dates are agreed in a written proposal.</p><p className="corp-small">Prefer email? <a href="mailto:training@htbconsults.com?subject=Corporate%20training%20enquiry">training@htbconsults.com</a></p></Reveal>
              {status === "sent" ? (
                <div role="status" className="corp-success"><CheckCircle2 size={28} aria-hidden="true" /><strong>Thank you, your enquiry has been sent.</strong><p>The Academy team will reply to the email address you gave. If you do not hear from us within a few working days, please email training@htbconsults.com.</p><button type="button" className="corp-button corp-gold" onClick={() => setStatus("idle")}>Send another enquiry</button></div>
              ) : (
                <form className="corp-form" onSubmit={submit} noValidate={false}>
                  <fieldset><legend>About your organisation</legend>
                    <label>Organisation name<input required maxLength={150} autoComplete="organization" value={form.organisation} onChange={(e) => set("organisation", e.target.value)} /></label>
                    <label>Type of organisation<select required value={form.organisationType} onChange={(e) => set("organisationType", e.target.value)}><option value="">Choose one</option>{ORG_TYPES.map((o) => <option key={o}>{o}</option>)}</select></label>
                    <label>Location (city and country)<input maxLength={150} autoComplete="address-level2" value={form.location} onChange={(e) => set("location", e.target.value)} /></label>
                  </fieldset>
                  <fieldset><legend>Your details</legend>
                    <label>Your name<input required maxLength={100} autoComplete="name" value={form.contactName} onChange={(e) => set("contactName", e.target.value)} /></label>
                    <label>Your role<input maxLength={100} autoComplete="organization-title" value={form.role} onChange={(e) => set("role", e.target.value)} /></label>
                    <label>Work email<input required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></label>
                    <label>Phone (optional)<input type="tel" maxLength={40} autoComplete="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></label>
                  </fieldset>
                  <fieldset><legend>Training areas of interest</legend>
                    <div className="corp-checks">
                      {[...FOLDERS.map((f) => f.label), NOT_SURE].map((d) => (
                        <label key={d} className="corp-check"><input type="checkbox" checked={form.disciplines.includes(d)} onChange={() => toggle(d)} /><span>{d}</span></label>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset><legend>Training requirements</legend>
                    <label>Approximate number of participants<select required value={form.groupSize} onChange={(e) => set("groupSize", e.target.value)}><option value="">Choose one</option>{GROUP_SIZES.map((o) => <option key={o}>{o}</option>)}</select></label>
                    <label>Preferred delivery<select required value={form.delivery} onChange={(e) => set("delivery", e.target.value)}><option value="">Choose one</option>{DELIVERY.map((o) => <option key={o}>{o}</option>)}</select></label>
                    <label>When would you like to start? (optional)<input maxLength={100} placeholder="For example: September 2027" value={form.timeframe} onChange={(e) => set("timeframe", e.target.value)} /></label>
                    <label className="corp-wide">Training objectives and audience<textarea required rows={5} maxLength={4000} placeholder="What should participants be able to do after the training? Who will attend?" value={form.objectives} onChange={(e) => set("objectives", e.target.value)} /></label>
                  </fieldset>
                  <input className="corp-honeypot" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={(e) => set("website", e.target.value)} />
                  <label className="corp-check corp-consent"><input required type="checkbox" checked={form.consent} onChange={(e) => set("consent", e.target.checked)} /><span>I have read the <Link to="/privacy" target="_blank" rel="noopener noreferrer">privacy notice</Link> and agree that HTB Academy may contact me about this enquiry.</span></label>
                  {status === "error" && <p role="alert" className="corp-error">{error}</p>}
                  <button type="submit" className="corp-button corp-gold" disabled={status === "sending"}>{status === "sending" ? "Sending…" : <>Send enquiry <ArrowRight size={16} /></>}</button>
                </form>
              )}
            </div>
          </section>
        </main>
      </div>
    </Layout>
  );
};

export default CorporateTraining;
