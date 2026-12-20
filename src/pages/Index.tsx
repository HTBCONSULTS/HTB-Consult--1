import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, Brain, BriefcaseBusiness, Building2, CheckCircle2, Clock3, Layers, Mail, Shield, Target, UserCheck, Users } from "lucide-react";
import Layout from "@/components/Layout";
import { useCourses } from "@/hooks/use-courses";
import "./IndexV2.css";

const pathways = [
  {
    key: "Business Analysis & Digital Transformation",
    title: "Business Analysis & Digital Transformation",
    badge: "Flagship",
    description: "Build capability in requirements engineering, stakeholder management, BPMN, Agile, business systems and practical digital transformation delivery.",
    audience: "Aspiring BAs, career changers and working professionals.",
    icon: BarChart3,
    tone: "orange",
  },
  {
    key: "Business Process Improvement & Operational Excellence",
    title: "Business Process Improvement & Operational Excellence",
    badge: "Process Excellence",
    description: "Learn process discovery, AS-IS/TO-BE mapping, BPMN, root cause analysis, customer journeys, KPI design and continuous improvement.",
    audience: "Business Analysts, operations professionals, managers and business owners.",
    icon: Target,
    tone: "green",
  },
  {
    key: "Change Management & Business Transformation",
    title: "Change Management & Business Transformation",
    badge: "Transformation",
    description: "Develop practical skills in change impact assessment, stakeholder engagement, communication, adoption and benefits realisation.",
    audience: "Project professionals, team leaders, managers and change practitioners.",
    icon: Users,
    tone: "purple",
  },
  {
    key: "Agile, Product & Project Delivery Management",
    title: "Agile, Product & Project Delivery Management",
    badge: "Agile Delivery",
    description: "Build capability in Scrum, Kanban, Product Ownership, backlog management, user stories, Jira and project execution.",
    audience: "Aspiring Product Owners, Scrum Masters, delivery leads and project professionals.",
    icon: Layers,
    tone: "blue",
  },
  {
    key: "Cybersecurity Bootcamp",
    title: "Cybersecurity Bootcamp",
    badge: "Five-Day Bootcamp",
    description: "Learn to protect devices and networks, spot cyber threats, investigate security alerts and respond to incidents through practical guided learning.",
    audience: "Beginners and career changers exploring their first role in cybersecurity.",
    icon: Shield,
    tone: "teal",
  },
  {
    key: "AI, Large Language Models & Prompt Engineering",
    title: "AI, Large Language Models & Prompt Engineering",
    badge: "AI Skills",
    description: "Understand generative AI, write effective prompts and build practical workflows for research, communication and productivity.",
    audience: "Students, professionals and business owners. No coding experience required.",
    icon: Brain,
    tone: "indigo",
  },
];

const pathwaySteps = [
  { number: "01", title: "Foundation Bootcamp", description: "Understand essential concepts and build a confident starting point." },
  { number: "02", title: "Practical Application & Simulation", description: "Apply learning to exercises, realistic scenarios and case studies." },
  { number: "03", title: "Domain Specialisation", description: "Develop knowledge relevant to your chosen industry or discipline." },
  { number: "04", title: "Industry Projects & Mentorship", description: "Explore project experience and receive guidance from practitioners." },
];

const faqs = [
  ["Do I need previous experience?", "Foundation programmes are intended for beginners. Advanced courses may have their own entry requirements, which will be shown on the course page."],
  ["Can I study while working?", "Our planned flexible format combines live sessions with guided independent learning. Check the published cohort timetable before enrolling."],
  ["How do I register?", "Choose a training area and review its course page. When a cohort is confirmed, the Academy will show the registration and payment journey."],
  ["Will I receive a certificate?", "Certificate criteria depend on the programme and cohort. The applicable requirements will be published with the course details."],
];

const Index = () => {
  const { data: courses } = useCourses();
  const courseCount = courses?.length;

  return (
    <Layout>
      <div className="htb20-home">
        <main id="main">
          <section className="htb20-hero" id="home">
            <div className="htb20-wrap htb20-hero-grid">
              <div>
                <span className="htb20-eyebrow">Welcome to HTB Academy</span>
                <h1>Build capability for the future of work.</h1>
                <p className="htb20-lead">Make room for your next chapter. Develop practical skills, grow your confidence and advance your career with learning designed around your existing commitments.</p>
                <div className="htb20-actions">
                  <Link className="htb20-button htb20-gold" to="/courses">Explore courses <ArrowRight size={16} /></Link>
                  <Link className="htb20-button htb20-outline" to="/training-calendar">View training calendar</Link>
                </div>
                <p className="htb20-note">For students, graduates, working professionals and career changers.</p>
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
              <div className="htb20-sectionhead"><span className="htb20-eyebrow">Explore our programmes</span><h2>Find the right course for you.</h2><p>Six training areas, from business and technology to cybersecurity and AI. Choose the direction that fits your ambitions.</p></div>
              <div className="htb20-filters"><span className="htb20-filter-active">All training areas</span><span>{courseCount === undefined ? "Programme dates, fees and availability are subject to confirmation." : `${courseCount} published course${courseCount === 1 ? "" : "s"} currently available.`}</span></div>
              <div className="htb20-course-grid">
                {pathways.map((pathway) => {
                  const Icon = pathway.icon;
                  const count = courses?.filter((course) => course.category === pathway.key).length;
                  return <article className={`htb20-course htb20-${pathway.tone}`} key={pathway.key}>
                    <div className="htb20-course-top"><Icon aria-hidden="true" /><span>{pathway.badge}</span></div>
                    <div className="htb20-course-body"><span className="htb20-tag">{count ? `${count} published course${count === 1 ? "" : "s"}` : "Programme pathway"}</span><h3>{pathway.title}</h3><p>{pathway.description}</p><div className="htb20-audience"><Users size={15} /> <span>{pathway.audience}</span></div><Link className="htb20-button htb20-small-button" to={`/courses?category=${encodeURIComponent(pathway.key)}`}>View courses <ArrowRight size={14} /></Link></div>
                  </article>;
                })}
              </div>
              <p className="htb20-notice">Programme dates, fees and availability are subject to confirmation. This public page does not accept payments.</p>
            </div>
          </section>

          <section className="htb20-soft" id="pathways">
            <div className="htb20-wrap">
              <div className="htb20-sectionhead"><span className="htb20-eyebrow">Our learning pathway</span><h2>From foundation to industry impact.</h2><p>A structured progression, with the depth of training matched to your chosen discipline.</p></div>
              <div className="htb20-path-grid">{pathwaySteps.map((step) => <article key={step.number}><b>{step.number}</b><h3>{step.title}</h3><p>{step.description}</p></article>)}</div>
            </div>
          </section>

          <section id="calendar">
            <div className="htb20-wrap htb20-split">
              <div><span className="htb20-eyebrow">Plan your professional growth</span><h2>2027 training calendar</h2><p className="htb20-lead">Learn without putting your career on hold. Explore our planned evening learning format, with live sessions and guided independent study.</p><Link className="htb20-button htb20-gold" to="/sessions">View training calendar <ArrowRight size={16} /></Link></div>
              <div className="htb20-schedule"><span className="htb20-tag">Programme dates to be confirmed</span><h3>Planned programme catalogue</h3><p>Exact cohort dates, times and fees will be published when confirmed by the Academy team.</p><div className="htb20-schedule-row"><strong>Learning format</strong><span>Evening live sessions and guided independent learning</span></div><div className="htb20-schedule-row"><strong>Availability</strong><span>Register your interest to receive programme updates</span></div><Link to="/contact" className="htb20-text-link">Register your interest <ArrowRight size={14} /></Link></div>
            </div>
          </section>

          <section className="htb20-dark" id="about">
            <div className="htb20-wrap htb20-split"><div><span className="htb20-eyebrow">Why HTB Academy</span><h2>We don’t just teach. We prepare you for impact.</h2><p>Our approach brings together structured learning, practical application and professional development. Knowledge is most valuable when you can put it to work.</p></div><div className="htb20-reasons"><div><BriefcaseBusiness size={20} /><span><strong>Practical and relevant learning</strong>Develop your skills through exercises and business scenarios.</span></div><div><Clock3 size={20} /><span><strong>Learning that fits your life</strong>Live sessions and independent learning around existing commitments.</span></div><div><Target size={20} /><span><strong>Progress with purpose</strong>Build confidence and capability through structured progression.</span></div></div></div>
          </section>

          <section id="corporate" className="htb20-soft"><div className="htb20-wrap htb20-corporate"><div><span className="htb20-eyebrow">For organisations and institutions</span><h2>Develop the capability of your people.</h2></div><div><p>Discuss tailored training for teams, schools, colleges and organisations. Tell us about your training objectives, audience and preferred delivery format.</p><a className="htb20-button htb20-gold" href="mailto:training@htbconsults.com?subject=Corporate%20training%20enquiry">Discuss corporate training <Mail size={16} /></a></div></div></section>

          <section id="faq" className="htb20-faq"><div className="htb20-wrap htb20-split"><div><span className="htb20-eyebrow">Before you begin</span><h2>Frequently asked questions</h2></div><div>{faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></div></section>

          <section id="contact" className="htb20-contact"><div className="htb20-wrap htb20-contact-inner"><div><span className="htb20-eyebrow">Start a conversation</span><h2>Ready for your next step?</h2><p>Need help choosing a programme? Get in touch with the Academy team.</p><a className="htb20-contact-email" href="mailto:training@htbconsults.com"><Mail size={16} /> training@htbconsults.com</a></div><div className="htb20-actions"><Link className="htb20-button htb20-gold" to="/contact">Register your interest <ArrowRight size={16} /></Link><Link className="htb20-button htb20-outline" to="/courses">Explore courses</Link></div></div></section>
        </main>
      </div>
    </Layout>
  );
};

export default Index;
