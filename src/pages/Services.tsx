import { Link } from "react-router-dom";
import Layout from "@/components/Layout";
import { CtaBand, PageHero, Section } from "@/components/public/PublicShell";

/* Learning Pathways: how learning progresses, where to start and the enrolment journey. */
const stages = [
  { n: "01", title: "Foundation learning", points: ["Core concepts in your chosen discipline", "Essential tools, terminology and methods", "Confidence through guided learning"], outcome: "Build a strong foundation." },
  { n: "02", title: "Practical application", points: ["Workshops and realistic case studies", "Templates, exercises and peer learning", "Feedback from experienced practitioners"], outcome: "Apply knowledge with confidence." },
  { n: "03", title: "Domain specialisation", points: ["Sector and role-focused applications", "Advanced tools, methods and frameworks", "Specialist programmes as they become available"], outcome: "Develop deeper expertise." },
  { n: "04", title: "Professional impact", points: ["Applied projects and workplace challenges", "Mentoring, portfolio development and guidance", "Continued learning and career planning"], outcome: "Build evidence of professional capability.", gold: true },
];

const starts = [
  { tag: "Foundation", title: "New to the subject", text: "Build your knowledge from the beginning with a structured foundation in your chosen discipline.", cta: "Explore foundation programmes", to: "/courses" },
  { tag: "Practical application", title: "Some experience already", text: "Strengthen your existing knowledge through guided exercises, realistic scenarios and practical work.", cta: "Explore practical learning", to: "/courses" },
  { tag: "Advanced pathway", title: "Experienced professional", text: "Develop specialist capability and discuss opportunities for advanced learning, mentoring and applied projects.", cta: "Talk to an advisor", to: "/contact" },
];

const journey = [
  { n: "01", title: "Explore programmes", text: "Find your learning direction." },
  { n: "02", title: "Register interest", text: "Share your interest with us." },
  { n: "03", title: "Confirm your place", text: "Review the dates and fees." },
  { n: "04", title: "Access your learning", text: "Sign in when access is confirmed." },
  { n: "05", title: "Learn and apply", text: "Build capability through practice." },
  { n: "06", title: "Complete and get certified", text: "Meet the programme requirements.", gold: true },
];

const Services = () => (
  <Layout>
    <div className="pp">
      <PageHero
        crumbs={[{ label: "Home", to: "/" }, { label: "Learning Pathways" }]}
        eyebrow="Learning pathways"
        title="Your journey to industry impact."
        intro="A structured learning route across all six HTB Academy disciplines. Start with the right foundation, develop practical capability and progress towards professional impact."
        actions={[{ label: "Explore the pathway", href: "#how-learning-progresses", arrow: true }, { label: "Explore programmes", to: "/courses", variant: "outline" }]}
        image="/photos/training-room-wide.webp"
        alt="A facilitator leading a training session for a room of learners."
        caption="Start where you are. Grow with purpose."
        captionSub="Structured learning. Practical application. Professional impact."
      />

      <Section id="how-learning-progresses" eyebrow="How learning progresses" title="Progressively build. Continuously grow." intro="Four stages designed to move from understanding to application, deepening expertise and professional development.">
        <div className="pp-grid pp-grid-4">
          {stages.map((s) => (
            <article className="pp-card" key={s.n}>
              <span className={`pp-num${s.gold ? " pp-gold" : ""}`}>{s.n}</span>
              <h3>{s.title}</h3>
              <ul className="pp-list" style={{ marginBottom: 18 }}>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
              <div className="pp-rule"><span className="pp-outcome">Outcome</span><strong>{s.outcome}</strong></div>
            </article>
          ))}
        </div>
        <p className="pp-note">Specialisation, projects and mentorship depend on the discipline, programme and confirmed availability.</p>
      </Section>

      <Section tone="cream" eyebrow="Choose your starting point" title="Start where you are." intro="Your starting point depends on your experience and learning goals.">
        <div className="pp-grid pp-grid-3">
          {starts.map((s) => (
            <article className="pp-card" key={s.title} style={{ padding: "20px 22px" }}>
              <span className="pp-mini">{s.tag}</span>
              <h3 style={{ fontSize: 22, marginBottom: 8 }}>{s.title}</h3>
              <p style={{ fontSize: 13.5, marginBottom: 14 }}>{s.text}</p>
              <div className="pp-rule" style={{ paddingTop: 12 }}><Link className="pp-link" to={s.to}>{s.cta} →</Link></div>
            </article>
          ))}
        </div>
      </Section>

      <Section center eyebrow="Your enrolment journey" title="Your journey with HTB Academy." intro="From exploring the right programme to accessing your learning and completing your training.">
        <ol className="pp-steps" style={{ listStyle: "none", padding: 0 }}>
          {journey.map((j) => (
            <li className="pp-step" key={j.n}>
              <span className={`pp-num${j.gold ? " pp-gold" : ""}`}>{j.n}</span>
              <h3>{j.title}</h3>
              <p>{j.text}</p>
            </li>
          ))}
        </ol>
        <p className="pp-note" style={{ textAlign: "center" }}>Registering your interest does not secure a place. Enrolment and course access are confirmed separately.</p>
      </Section>

      <CtaBand
        title="Your next step starts here."
        text="Choose a training discipline and start planning your professional development."
        actions={[{ label: "View courses", to: "/courses", arrow: true }, { label: "Talk to an advisor", to: "/contact", variant: "outline" }]}
      />
    </div>
  </Layout>
);

export default Services;
