import Layout from "@/components/Layout";
import { Btn, CtaBand, PageHero, Section } from "@/components/public/PublicShell";

const differentiators = [
  { title: "Practical, hands-on learning", text: "Case studies, scenarios and guided exercises that build skills you can use at work." },
  { title: "Industry-experienced mentorship", text: "Learn from practitioners across business, technology, delivery and leadership." },
  { title: "Structured learning pathway", text: "A clear journey from foundation to industry impact and career growth." },
  { title: "Career-focused training", text: "We focus on the skills, mindset and portfolio that employers value." },
  { title: "Practical tools and resources", text: "Course resources, templates and frameworks you can reuse in your own work." },
  { title: "A supportive community", text: "Learn alongside students, graduates, working professionals and career changers." },
];

const pillars = [
  { title: "Right mindset", text: "Problem-solving, curiosity and business acumen first." },
  { title: "Strong foundation", text: "Proven concepts and good practice in your discipline." },
  { title: "Practical application", text: "Scenarios, case studies and practical workshops." },
  { title: "Industry exposure", text: "Real workplace situations and professional expectations." },
  { title: "Career impact", text: "Prepared to deliver impact and grow your career." },
];

const audiences = [
  {
    title: "Individuals",
    text: "Students, graduates, career changers and professionals building practical capability.",
    points: ["Structured routes from foundation to impact", "Mentorship and a supportive community", "Certificate of completion where requirements are met"],
    cta: { label: "Explore programmes", to: "/courses" },
  },
  {
    title: "Organisations",
    text: "Teams and leaders who want practical training shaped around their business needs.",
    points: ["Team programmes and workshops", "Leadership, delivery and change skills", "Tailored corporate training"],
    cta: { label: "Corporate training", to: "/corporate-training" },
  },
];

const About = () => (
  <Layout>
    <div className="pp">
      <PageHero
        crumbs={[{ label: "Home", to: "/" }, { label: "Why HTB Academy" }]}
        eyebrow="Why HTB Academy"
        title="Why HTB Academy?"
        intro="We don't just teach theory. We help people build the practical confidence to create real impact in their work. Our goal is simple: equip you with the mindset, skills and experience to thrive in the real world."
        actions={[{ label: "Explore programmes", to: "/courses", arrow: true }, { label: "Our learning approach", href: "#approach", variant: "outline" }]}
        image="/photos/meeting.webp"
        alt="A team meeting around a table, discussing a project."
        caption="Mindset before skillset."
        captionSub="Practical. Structured. Industry focused."
      />

      <Section eyebrow="What makes HTB Academy different" title="Practical. Structured. Industry focused.">
        <div className="pp-grid pp-grid-3">
          {differentiators.map((d) => (
            <article className="pp-card" key={d.title}>
              <h3 style={{ fontSize: 20 }}>{d.title}</h3>
              <p>{d.text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section id="approach" tone="navy" eyebrow="Our approach" title="Mindset Before Skillset®">
        <div className="pp-pillars">
          {pillars.map((p) => (
            <div key={p.title}><strong>{p.title}</strong><span>{p.text}</span></div>
          ))}
        </div>
      </Section>

      <section id="htb-consult" className="pp-section" style={{ scrollMarginTop: 90 }}>
        <div className="pp-wrap pp-split">
          <div>
            <span className="pp-eyebrow">Who we are</span>
            <h2 style={{ fontSize: "clamp(28px,3.4vw,40px)", marginBottom: 14 }}>Built from real consulting experience.</h2>
            <p style={{ color: "var(--pp-muted)", marginBottom: 16 }}>
              HTB Academy is the learning arm of HTB Consult. Our programmes are shaped by the problems consultants solve every day, so what you learn is grounded in how work actually gets done.
            </p>
            <ul className="pp-list pp-ticks">
              <li>Programmes designed by practitioners</li>
              <li>Learning tied to real workplace situations</li>
              <li>Mentorship, community and a clear route to progress</li>
            </ul>
            <div className="pp-actions" style={{ marginTop: 22 }}>
              <Btn label="View our learning pathways" to="/services" variant="outline" arrow />
            </div>
          </div>
          <figure className="pp-figure">
            <img src="/photos/workshop.webp" alt="Learners working together in a practical workshop." loading="lazy" />
            <figcaption><strong>Real work. Real skills.</strong></figcaption>
          </figure>
        </div>
      </section>

      <Section tone="cream" eyebrow="Who we support" title="Learning for people and teams.">
        <div className="pp-grid pp-grid-2">
          {audiences.map((a) => (
            <article className="pp-card" key={a.title}>
              <h3>{a.title}</h3>
              <p style={{ marginBottom: 14 }}>{a.text}</p>
              <ul className="pp-list pp-ticks" style={{ marginBottom: 18 }}>{a.points.map((p) => <li key={p}>{p}</li>)}</ul>
              <div><Btn {...a.cta} variant="outline" small arrow /></div>
            </article>
          ))}
        </div>
        <div className="pp-callout">
          <strong>Certificate of completion.</strong> Receive a certificate when you meet the requirements set for your programme. Requirements vary by programme.
        </div>
      </Section>

      <CtaBand
        title="Ready to build capability that creates impact?"
        text="Join HTB Academy and take the next step in your professional growth across business, technology, delivery and leadership."
        actions={[{ label: "Register", to: "/auth?tab=signup", arrow: true }, { label: "View programmes", to: "/courses", variant: "outline" }]}
      />
    </div>
  </Layout>
);

export default About;
