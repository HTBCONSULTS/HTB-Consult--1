import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Search,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  Mail,
  Target,
  UserCheck,
  Users,
} from "lucide-react";
import Layout from "@/components/Layout";
import RegisterInterestDialog from "@/components/RegisterInterestDialog";
import Reveal from "@/components/Reveal";
import { useCourses } from "@/hooks/use-courses";
import { FOLDERS } from "@/lib/pathways";
import "./IndexV2.css";

const pathwaySteps = [
  { number: "01", title: "Foundation", description: "Build essential concepts and a confident starting point." },
  { number: "02", title: "Practical application", description: "Apply learning through exercises, scenarios and case studies." },
  { number: "03", title: "Specialisation", description: "Develop capability in the discipline that fits your ambitions." },
  { number: "04", title: "Industry impact", description: "Turn your learning into meaningful professional progress." },
];

const faqs = [
  { q: "Do I need previous experience?", a: "Foundation programmes are intended for beginners; advanced programmes may have entry requirements." },
  { q: "Can I study while working?", a: "Our planned flexible format is designed around existing commitments. Check the published cohort timetable before enrolling." },
  { q: "How do I register?", a: "Choose a training area and register your interest. Confirmed cohorts will have their own registration journey; registering interest does not secure a place." },
  { q: "Will I receive a certificate?", a: "Certificate eligibility and completion requirements will be specified for each confirmed programme." },
];

const Index = () => {
  const { data: courses } = useCourses();
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("");
  const [interestOpen, setInterestOpen] = useState(false);
  const [interestArea, setInterestArea] = useState("");

  const openInterest = (label = "") => {
    setInterestArea(label);
    setInterestOpen(true);
  };

  const visiblePathways = useMemo(() => {
    const q = query.toLowerCase().trim();
    return FOLDERS.filter(
      (p) => (!area || p.key === area) && (!q || `${p.label} ${p.description} ${p.audience}`.toLowerCase().includes(q)),
    );
  }, [query, area]);

  return (
    <Layout>
      <div className="htb20-home">
        <main id="main">
          <section className="htb20-hero" id="home">
            <div className="htb20-wrap htb20-hero-grid">
              <div>
                <Reveal onLoad index={0}><span className="htb20-eyebrow">Welcome to HTB Academy</span></Reveal>
                <Reveal onLoad index={1}><h1>Build capability for the future of work.</h1></Reveal>
                <Reveal onLoad index={2}><p className="htb20-lead">HTB Academy is a professional skills and workforce development academy. Practical learning across business analysis, cybersecurity, agile and project delivery, AI, leadership, and process improvement and change, for individuals and organisations.</p></Reveal>
                <Reveal onLoad index={3} className="htb20-actions">
                  <Link className="htb20-button htb20-gold" to="/courses">Explore courses <ArrowRight size={16} /></Link>
                  <Link className="htb20-button htb20-outline" to="/corporate-training">Training for organisations</Link>
                </Reveal>
                <Reveal onLoad index={4}><p className="htb20-note">Structured training, practical application and professional guidance.</p></Reveal>
              </div>
              <Reveal onLoad index={2} className="htb20-hero-art htb20-hero-photo" aria-label="HTB Academy learning pathway">
                <img src="/photos/training-room-wide.webp" width="1085" height="722" fetchPriority="high" decoding="async" alt="A facilitator leading a training session for a room of professionals" />
                <div className="htb20-hero-caption">
                  <strong>Build skills. Grow mindset. Create impact.</strong>
                  <span>Your ambition. Your pace. Your next step.</span>
                </div>
              </Reveal>
            </div>
          </section>

          <section className="htb20-strip" aria-label="Academy benefits">
            <div className="htb20-wrap htb20-strip-grid">
              <Reveal index={0}><CheckCircle2 size={18} /><strong>Live online learning</strong><small>Learn with structure and support.</small></Reveal>
              <Reveal index={1}><Clock3 size={18} /><strong>Flexible by design</strong><small>Fit learning around your commitments.</small></Reveal>
              <Reveal index={2}><BriefcaseBusiness size={18} /><strong>Practical capability</strong><small>Build skills you can apply at work.</small></Reveal>
              <Reveal index={3}><UserCheck size={18} /><strong>Professional guidance</strong><small>Learn from experienced practitioners.</small></Reveal>
            </div>
          </section>

          <section id="courses">
            <div className="htb20-wrap">
              <Reveal className="htb20-sectionhead">
                <span className="htb20-eyebrow">Explore our programmes</span>
                <h2>Find the direction that fits you.</h2>
                <p>Six official training pathways across business, delivery, cybersecurity, AI, leadership and change. Choose a pathway to see its courses and programme detail.</p>
              </Reveal>
              <Reveal index={1} className="htb20-filters">
                <div className="htb20-search"><Search size={16} aria-hidden="true" /><input type="search" aria-label="Search training areas" placeholder="Search courses or skills" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
                <select aria-label="Filter by training area" value={area} onChange={(e) => setArea(e.target.value)}>
                  <option value="">All training areas</option>
                  {FOLDERS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                </select>
                <span>{courses ? (courses.length ? `${courses.length} course${courses.length === 1 ? "" : "s"} available now. Other programmes are upcoming.` : "Programmes are being prepared for 2027. Register your interest to hear first.") : "Available courses and upcoming programmes are shown on the Courses page."}</span>
              </Reveal>
              <div className="htb20-course-grid">
                {visiblePathways.length === 0 && <p className="htb20-empty">No matching training areas. Try another search.</p>}
                {visiblePathways.map((pathway, idx) => {
                  const Icon = pathway.icon;
                  const count = courses?.filter((course) => course.category === pathway.key || pathway.aliases.includes(course.category)).length;
                  return <Reveal as="article" index={idx % 3} className={`htb20-course htb20-${pathway.tone}`} key={pathway.key}>
                    <div className="htb20-course-top"><Icon aria-hidden="true" /><span>{pathway.tag}</span></div>
                    <div className="htb20-course-body">
                      <span className={`htb20-tag ${count ? "htb20-available" : "htb20-upcoming"}`}>{count ? `${count} course${count === 1 ? "" : "s"} available now` : "Upcoming programme"}</span>
                      <h3>{pathway.label}</h3>
                      <p>{pathway.description}</p>
                      <div className="htb20-audience"><Users size={15} /><span>{pathway.audience}</span></div>
                      <div className="htb20-card-actions">{count ? <><Link className="htb20-button htb20-small-button" to={`/courses?category=${encodeURIComponent(pathway.key)}`}>View courses <ArrowRight size={14} /></Link><button type="button" className="htb20-link-button" onClick={() => openInterest(pathway.label)}>Register interest</button></> : <><button type="button" className="htb20-button htb20-small-button" onClick={() => openInterest(pathway.label)}>Register interest <ArrowRight size={14} /></button><Link className="htb20-link-button" to={`/courses?category=${encodeURIComponent(pathway.key)}`}>Programme details</Link></>}</div>
                    </div>
                  </Reveal>;
                })}
              </div>
              <p className="htb20-notice">Programme dates, fees and availability are subject to confirmation. This public overview does not accept payments.</p>
            </div>
          </section>

          <section className="htb20-soft" id="pathways">
            <div className="htb20-wrap">
              <Reveal className="htb20-sectionhead"><span className="htb20-eyebrow">Learning pathways</span><h2>Progress with purpose.</h2><p>Our dedicated Learning Pathways page explains how the Academy supports progression from foundation learning to practical impact.</p><Link className="htb20-text-link" to="/services">View learning pathways <ArrowRight size={14} /></Link></Reveal>
              <div className="htb20-path-grid">{pathwaySteps.map((step, i) => <Reveal as="article" index={i} key={step.number}><b>{step.number}</b><h3>{step.title}</h3><p>{step.description}</p></Reveal>)}</div>
            </div>
          </section>

          <section id="calendar">
            <div className="htb20-wrap htb20-split">
              <Reveal>
                <span className="htb20-eyebrow">Plan your professional growth</span>
                <h2>2027 training calendar</h2>
                <p className="htb20-lead">Learn without putting your career on hold. Explore our planned evening learning format, with live sessions and guided independent study.</p>
                <p>Exact cohort dates, times and fees will be published when confirmed.</p>
                <div className="htb20-actions">
                  <button type="button" className="htb20-button" onClick={() => openInterest()}>Register your interest</button>
                  <Link className="htb20-button htb20-outline" to="/training-calendar"><CalendarDays size={16} /> Full training calendar</Link>
                </div>
                <figure className="htb20-photo"><img src="/photos/training-room.webp" width="900" height="600" loading="lazy" decoding="async" alt="A facilitator presenting to a full training room of professionals" /></figure>
              </Reveal>
              <Reveal index={1} className="htb20-schedule">
                <span className="htb20-tag">Planned programme catalogue · dates to be confirmed</span>
                {FOLDERS.map((p) => <div className="htb20-schedule-row" key={p.key}><strong>{p.label}</strong><span>Upcoming cohort · date to be confirmed</span></div>)}
              </Reveal>
            </div>
          </section>

          <section className="htb20-dark" id="about">
            <div className="htb20-wrap htb20-split"><Reveal><span className="htb20-eyebrow">Why HTB Academy</span><h2>Learning should lead somewhere.</h2><p>HTB Academy combines structured learning, practical application and professional development across six disciplines, so knowledge can be put to work.</p><Link className="htb20-button htb20-gold" to="/about">Why HTB Academy <ArrowRight size={16} /></Link><figure className="htb20-photo"><img src="/photos/documents.webp" width="900" height="600" loading="lazy" decoding="async" alt="Colleagues reviewing a document together" /></figure></Reveal><Reveal index={1} className="htb20-reasons"><div><BriefcaseBusiness size={20} /><span><strong>Practical and relevant</strong>Develop capability through exercises and business scenarios.</span></div><div><Clock3 size={20} /><span><strong>Designed around real commitments</strong>Use clear routes and dedicated pages to plan your next step.</span></div><div><Target size={20} /><span><strong>Progress with purpose</strong>Build confidence through structured progression.</span></div></Reveal></div>
          </section>

          <section className="htb20-soft" id="corporate">
            <div className="htb20-wrap htb20-corporate">
              <Reveal><span className="htb20-eyebrow">For organisations and institutions</span><h2>Develop the capability of your people.</h2><p>HTB Academy designs training for businesses, schools, colleges and other organisations across all six disciplines. Tell us your objectives, audience and preferred delivery format and we will respond with a proposal.</p></Reveal>
              <Reveal index={1}><figure className="htb20-photo htb20-photo-corp"><img src="/photos/workshop.webp" width="900" height="506" loading="lazy" decoding="async" alt="A team working together in a planning workshop" /></figure><Link className="htb20-button htb20-gold" to="/corporate-training"><Building2 size={16} /> Corporate training enquiry</Link></Reveal>
            </div>
          </section>

          <section className="htb20-faq" id="faq">
            <div className="htb20-wrap">
              <Reveal className="htb20-sectionhead"><span className="htb20-eyebrow">Before you begin</span><h2>Frequently asked questions</h2></Reveal>
              {faqs.map((f, i) => <Reveal as="details" index={i} key={f.q}><summary>{f.q}</summary><p>{f.a}</p></Reveal>)}
            </div>
          </section>

          <section className="htb20-contact"><div className="htb20-wrap htb20-contact-inner"><Reveal><span className="htb20-eyebrow">Start a conversation</span><h2>Ready for your next step?</h2><p>Need help choosing a programme? Get in touch with the Academy team.</p><a className="htb20-contact-email" href="mailto:training@htbconsults.com"><Mail size={16} /> training@htbconsults.com</a></Reveal><Reveal index={1} className="htb20-contact-side"><figure className="htb20-photo htb20-photo-small"><img src="/photos/training-room-wide.webp" width="1085" height="722" loading="lazy" decoding="async" alt="A training session in progress at HTB Academy" /></figure><div className="htb20-actions"><button type="button" className="htb20-button htb20-gold" onClick={() => openInterest()}>Register your interest <ArrowRight size={16} /></button><Link className="htb20-button htb20-outline" to="/training-calendar">View training calendar</Link></div></Reveal></div></section>
        </main>
      </div>
      <RegisterInterestDialog open={interestOpen} onOpenChange={setInterestOpen} defaultArea={interestArea} />
    </Layout>
  );
};

export default Index;
