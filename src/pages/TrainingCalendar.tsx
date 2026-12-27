import { ArrowRight, CalendarDays, Clock3, Mail } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import RegisterInterestDialog from "@/components/RegisterInterestDialog";
import Layout from "@/components/Layout";
import Reveal from "@/components/Reveal";
import { FOLDERS } from "@/lib/pathways";
import CohortCard from "@/components/CohortCard";
import { useCohorts } from "@/hooks/use-cohorts";
import { useAnnouncements } from "@/hooks/use-site-content";
import { programmeRegisterHref } from "@/lib/programmes";
import "./LandingV2.css";

const TrainingCalendar = () => {
  const { data: cohorts } = useCohorts();
  const announcements = useAnnouncements().data ?? [];
  const hasCohorts = (cohorts ?? []).length > 0;
  const [interestOpen, setInterestOpen] = useState(false);
  const confirmedKeys = new Set((cohorts ?? []).map((c) => FOLDERS.find((f) => f.key === c.course_category || f.aliases.includes(c.course_category))?.key));
  return (
  <Layout>
    <div className="htb20-landing-page">
      <main>
        <section className="relative overflow-hidden py-24 lg:py-32" style={{ background: "#f7f4ed" }}>
          <div className="container mx-auto px-6 lg:px-12 relative z-10">
            <div className="grid lg:grid-cols-[1.15fr_.85fr] gap-12 items-center">
            <div className="max-w-3xl">
              <Reveal onLoad index={0}><span className="htb20-page-label">Plan your professional growth</span></Reveal>
              <Reveal onLoad index={1}><h1 className="text-5xl md:text-6xl font-normal text-[#142d4e] leading-tight mt-4 mb-6">Training Calendar</h1></Reveal>
              <Reveal onLoad index={2}><p className="htb20-page-intro">Explore the Academy’s planned learning formats and register your interest while cohort dates are being confirmed.</p></Reveal>
              <Reveal onLoad index={3} className="flex flex-wrap gap-3 mt-8">
                <button type="button" onClick={() => setInterestOpen(true)} className="inline-flex items-center gap-2 rounded px-5 py-3 font-semibold" style={{ background: "#c8a65a", color: "#10233c" }}>Register your interest <ArrowRight size={16} /></button>
                <Link to="/courses" className="inline-flex items-center gap-2 rounded border px-5 py-3 font-semibold" style={{ borderColor: "#142d4e", color: "#142d4e" }}>Explore courses <ArrowRight size={16} /></Link>
              </Reveal>
            </div>
            <Reveal onLoad index={2} className="hidden lg:block">
              <figure className="htb20-photo" style={{ margin: 0 }}><img src="/photos/planning.webp" width="900" height="600" decoding="async" alt="Two colleagues reviewing charts and planning together at a desk" /></figure>
            </Reveal>
            </div>
          </div>
        </section>

        {announcements.length > 0 && (
          <section className="container mx-auto px-6 lg:px-12 pt-10" aria-label="Announcements">
            <ul className="space-y-3">
              {announcements.slice(0, 3).map((a) => (
                <li key={a.id} className="border border-border bg-card p-4">
                  <p className="font-semibold">{a.title}</p>
                  {a.body && <p className="text-sm text-muted-foreground mt-1">{a.body}</p>}
                  {a.link && (a.link.startsWith("/") ? <Link to={a.link} className="text-sm underline mt-1 inline-block">Read more</Link> : <a href={a.link} rel="noopener noreferrer" className="text-sm underline mt-1 inline-block">Read more</a>)}
                </li>
              ))}
            </ul>
          </section>
        )}

        {hasCohorts && (
          <section className="py-16 lg:py-20" aria-labelledby="cohort-heading">
            <div className="container mx-auto px-6 lg:px-12">
              <span className="htb20-page-label">Scheduled cohorts</span>
              <h2 id="cohort-heading" className="text-4xl font-normal text-[#142d4e] mt-3 mb-8">Confirmed cohort dates, times and fees</h2>
              <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
                {cohorts!.map((c) => (
                  <CohortCard
                    key={c.id}
                    cohort={c}
                    showCourse
                    action={
                      c.can_register ? (
                        <Link
                          to={Number(c.price) > 0 ? programmeRegisterHref(c.course_category) : `/course/${c.course_id}?cohort=${c.id}`}
                          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold"
                          style={{ background: "#c8a65a", color: "#10233c" }}
                        >
                          {Number(c.price) > 0 ? "Register" : "Join cohort"} <ArrowRight size={14} />
                        </Link>
                      ) : null
                    }
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="py-16 lg:py-24">
          <div className="container mx-auto px-6 lg:px-12">
            <div className="grid lg:grid-cols-[1fr_1.1fr] gap-10 items-start">
              <Reveal>
                <span className="htb20-page-label">2027 programme catalogue</span>
                <h2 className="text-4xl font-normal text-[#142d4e] mt-3 mb-4">Learning that fits around your commitments.</h2>
                <p className="text-[#596779] leading-relaxed">The Academy is planning flexible evening learning with live sessions and guided independent study. Exact cohort dates, session times, fees and availability will be published when confirmed.</p>
              </Reveal>
              <Reveal index={1} className="htb20-flow-card p-6 lg:p-8">
                <div className="flex items-center gap-3 pb-5 border-b" style={{ borderColor: "#dce2e8" }}><CalendarDays size={22} style={{ color: "#82642c" }} /><div><span className="htb20-page-label">Dates to be confirmed</span><h3 className="text-2xl font-normal text-[#142d4e] mt-1">Planned programme catalogue</h3></div></div>
                <div className="py-5 border-b" style={{ borderColor: "#dce2e8" }}><div className="flex gap-3"><Clock3 size={18} style={{ color: "#82642c" }} /><div><strong className="block text-[#142d4e]">Learning format</strong><span className="text-sm text-[#596779]">Evening live sessions and guided independent learning.</span></div></div></div>
                <div className="py-5"><div className="flex gap-3"><Mail size={18} style={{ color: "#82642c" }} /><div><strong className="block text-[#142d4e]">Stay informed</strong><span className="text-sm text-[#596779]">Register your interest to receive programme updates.</span></div></div></div>
                <div className="mt-2 mb-5 border-t" style={{ borderColor: "#dce2e8" }}>
                  <span className="htb20-page-label block mt-5">Planned programme catalogue · more dates to be confirmed</span>
                  {FOLDERS.map((p, i) => (
                    <Reveal key={p.key} index={i} className="py-4 border-b" style={{ borderColor: "#dce2e8" }}>
                      <strong className="block text-[#142d4e]">{p.label}</strong>
                      <span className="text-sm text-[#596779]">{confirmedKeys.has(p.key) ? "Confirmed cohort listed above" : "Upcoming cohort · date to be confirmed"}</span>
                    </Reveal>
                  ))}
                </div>
                <Link to="/contact" className="inline-flex items-center gap-2 font-semibold text-[#82642c]">Contact the Academy <ArrowRight size={15} /></Link>
              </Reveal>
            </div>
          </div>
        </section>
      </main>
    </div>
  <RegisterInterestDialog open={interestOpen} onOpenChange={setInterestOpen} />
  </Layout>
  );
};

export default TrainingCalendar;
