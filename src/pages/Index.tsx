import { Link } from "react-router-dom";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  Mail,
  Target,
  UserCheck,
  Users,
} from "lucide-react";
import Layout from "@/components/Layout";
import { useCourses } from "@/hooks/use-courses";
import { FOLDERS } from "@/lib/pathways";
import "./IndexV2.css";

const pathwaySteps = [
  { number: "01", title: "Foundation", description: "Build essential concepts and a confident starting point." },
  { number: "02", title: "Practical application", description: "Apply learning through exercises, scenarios and case studies." },
  { number: "03", title: "Specialisation", description: "Develop capability in the discipline that fits your ambitions." },
  { number: "04", title: "Industry impact", description: "Turn your learning into meaningful professional progress." },
];

const Index = () => {
  const { data: courses } = useCourses();

  return (
    <Layout>
      <div className="htb20-home">
        <main id="main">
          <section className="htb20-hero" id="home">
            <div className="htb20-wrap htb20-hero-grid">
              <div>
                <span className="htb20-eyebrow">Welcome to HTB Academy</span>
                <h1>Build capability for the future of work.</h1>
                <p className="htb20-lead">Practical learning for students, graduates, working professionals and career changers who want to grow with confidence.</p>
                <div className="htb20-actions">
                  <Link className="htb20-button htb20-gold" to="/courses">Explore courses <ArrowRight size={16} /></Link>
                  <Link className="htb20-button htb20-outline" to="/services">Explore learning pathways</Link>
                </div>
                <p className="htb20-note">Structured training, practical application and professional guidance.</p>
              </div>
              <div className="htb20-hero-art" aria-label="HTB Academy learning pathway">
                <span className="htb20-eyebrow">Your next chapter starts here</span>
                <strong>Build skills.<br />Grow mindset.<br />Create impact.</strong>
                <p>Your ambition. Your pace. Your next step.</p>
                <div className="htb20-steps" aria-hidden="true"><span /><span /><span /><span /></div>
              </div>
            </div>
          </section>

          <section className="htb20-strip" aria-label="Academy benefits">
            <div className="htb20-wrap htb20-strip-grid">
              <div><CheckCircle2 size={18} /><strong>Live online learning</strong><small>Learn with structure and support.</small></div>
              <div><Clock3 size={18} /><strong>Flexible by design</strong><small>Fit learning around your commitments.</small></div>
              <div><BriefcaseBusiness size={18} /><strong>Practical capability</strong><small>Build skills you can apply at work.</small></div>
              <div><UserCheck size={18} /><strong>Professional guidance</strong><small>Learn from experienced practitioners.</small></div>
            </div>
          </section>

          <section id="courses">
            <div className="htb20-wrap">
              <div className="htb20-sectionhead">
                <span className="htb20-eyebrow">Explore our programmes</span>
                <h2>Find the direction that fits you.</h2>
                <p>Six official training pathways across business, delivery, cybersecurity and AI. Choose a pathway to see its courses and programme detail.</p>
              </div>
              <div className="htb20-filters"><span className="htb20-filter-active">Six training pathways</span><span>{courses ? `${courses.length} published course${courses.length === 1 ? "" : "s"} currently available.` : "Published courses, dates and availability are shown on the Courses page."}</span></div>
              <div className="htb20-course-grid">
                {FOLDERS.map((pathway) => {
                  const Icon = pathway.icon;
                  const count = courses?.filter((course) => course.category === pathway.key || pathway.aliases.includes(course.category)).length;
                  return <article className={`htb20-course htb20-${pathway.tone}`} key={pathway.key}>
                    <div className="htb20-course-top"><Icon aria-hidden="true" /><span>{pathway.tag}</span></div>
                    <div className="htb20-course-body">
                      <span className="htb20-tag">{count ? `${count} published course${count === 1 ? "" : "s"}` : "Programme pathway"}</span>
                      <h3>{pathway.label}</h3>
                      <p>{pathway.description}</p>
                      <div className="htb20-audience"><Users size={15} /><span>{pathway.audience}</span></div>
                      <Link className="htb20-button htb20-small-button" to={`/courses?category=${encodeURIComponent(pathway.key)}`}>View courses <ArrowRight size={14} /></Link>
                    </div>
                  </article>;
                })}
              </div>
              <p className="htb20-notice">Programme dates, fees and availability are subject to confirmation. This public overview does not accept payments.</p>
            </div>
          </section>

          <section className="htb20-soft" id="pathways">
            <div className="htb20-wrap">
              <div className="htb20-sectionhead"><span className="htb20-eyebrow">Learning pathways</span><h2>Progress with purpose.</h2><p>Our dedicated Learning Pathways page explains how the Academy supports progression from foundation learning to practical impact.</p><Link className="htb20-text-link" to="/services">View learning pathways <ArrowRight size={14} /></Link></div>
              <div className="htb20-path-grid">{pathwaySteps.map((step) => <article key={step.number}><b>{step.number}</b><h3>{step.title}</h3><p>{step.description}</p></article>)}</div>
            </div>
          </section>

          <section className="htb20-dark" id="about">
            <div className="htb20-wrap htb20-split"><div><span className="htb20-eyebrow">Why HTB Academy</span><h2>Learning should lead somewhere.</h2><p>HTB Academy combines structured learning, practical application and professional development so knowledge can be put to work.</p><Link className="htb20-button htb20-gold" to="/about">Why HTB Academy <ArrowRight size={16} /></Link></div><div className="htb20-reasons"><div><BriefcaseBusiness size={20} /><span><strong>Practical and relevant</strong>Develop capability through exercises and business scenarios.</span></div><div><Clock3 size={20} /><span><strong>Designed around real commitments</strong>Use clear routes and dedicated pages to plan your next step.</span></div><div><Target size={20} /><span><strong>Progress with purpose</strong>Build confidence through structured progression.</span></div></div></div>
          </section>

          <section className="htb20-contact"><div className="htb20-wrap htb20-contact-inner"><div><span className="htb20-eyebrow">Start a conversation</span><h2>Ready for your next step?</h2><p>Need help choosing a programme? Get in touch with the Academy team.</p><a className="htb20-contact-email" href="mailto:training@htbconsults.com"><Mail size={16} /> training@htbconsults.com</a></div><div className="htb20-actions"><Link className="htb20-button htb20-gold" to="/contact">Register your interest <ArrowRight size={16} /></Link><Link className="htb20-button htb20-outline" to="/training-calendar">View training calendar</Link></div></div></section>
        </main>
      </div>
    </Layout>
  );
};

export default Index;
