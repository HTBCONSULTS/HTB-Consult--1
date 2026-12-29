import { ArrowRight } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router-dom";
import Layout from "@/components/Layout";
import CohortCard from "@/components/CohortCard";
import { useCohorts } from "@/hooks/use-cohorts";
import { useAnnouncements } from "@/hooks/use-site-content";
import { programmeRegisterHref } from "@/lib/programmes";
import { MONTHS, MONTH_CARDS, PROGRAMMES, WEEKS } from "@/data/q1-2027-calendar";
import "./LandingV2.css";
import "./TrainingCalendar.css";

const TrainingCalendar = () => {
  const { data: cohorts } = useCohorts();
  const announcements = useAnnouncements().data ?? [];
  const hasCohorts = (cohorts ?? []).length > 0;
  const weekRow = (i: number) => (i % 2 === 0 ? "q1cal-odd" : "");
  return (
  <Layout>
    <div className="htb20-landing-page q1cal">
      <main>
        <header className="q1cal-head">
          <div className="q1cal-wrap">
            <span className="q1cal-eyebrow">Upcoming training&nbsp; / &nbsp;January - March</span>
            <h1>Q1 2027 Training Calendar</h1>
            <p className="q1cal-sub">Build the skills for your next chapter.</p>
            <hr className="q1cal-rule" />
          </div>
        </header>

        <div className="q1cal-wrap">
          <div className="q1cal-months">
            {MONTH_CARDS.map((m) => <h2 key={m.month}>{m.month}</h2>)}
            {[0, 1].flatMap((row) =>
              MONTH_CARDS.map((m) => {
                const p = PROGRAMMES.find((x) => x.name === m.items[row])!;
                return (
                  <div className="q1cal-card" key={`${m.month}-${row}`} data-month={m.month.toUpperCase()}>
                    <small>{p.start}</small>
                    <h3>{p.name}</h3>
                    <i />
                  </div>
                );
              })
            )}
          </div>
          <p className="q1cal-live" style={{ marginTop: 18 }}>Live online training. &nbsp;|&nbsp; UK &amp; Nigeria</p>
          <p className="q1cal-note">Planned start dates are subject to confirmation.</p>

          {announcements.length > 0 && (
            <ul className="space-y-3" style={{ marginTop: 28 }} aria-label="Announcements">
              {announcements.slice(0, 3).map((a) => (
                <li key={a.id} className="border border-border bg-card p-4">
                  <p className="font-semibold">{a.title}</p>
                  {a.body && <p className="text-sm text-muted-foreground mt-1">{a.body}</p>}
                  {a.link && (a.link.startsWith("/") ? <Link to={a.link} className="text-sm underline mt-1 inline-block">Read more</Link> : <a href={a.link} rel="noopener noreferrer" className="text-sm underline mt-1 inline-block">Read more</a>)}
                </li>
              ))}
            </ul>
          )}

          <section className="q1cal-block" aria-labelledby="sched-h">
            <h2 id="sched-h" className="q1cal-title">Programme schedule</h2>
            <p className="q1cal-note">Planned teaching windows and live class days</p>
            <div className="q1cal-scroll">
              <table className="q1cal-table">
                <thead><tr><th>Programme</th><th>Dates (2027)</th><th>Duration</th><th>Live class days</th><th>UK time</th></tr></thead>
                <tbody>
                  {PROGRAMMES.map((p) => (
                    <tr key={p.name}>
                      <td>{p.name}</td><td>{p.dates}</td><td>{p.duration}</td><td>{p.days}</td>
                      <td>{p.time.map((t, i) => <span key={i} style={{ display: "block" }}>{t}</span>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="q1cal-foot">Nigeria time: Add 1 hour to UK times until 28 March; from then, both local times align.<br />* Saturday Cybersecurity classes and times are subject to confirmation.</p>
          </section>

          <section className="q1cal-block" style={{ borderTop: 0, marginTop: 24 }} aria-labelledby="glance-h">
            <h2 id="glance-h" className="q1cal-title">Training calendar at a glance</h2>
            <p className="q1cal-note">Programme activity by week commencing</p>
            <div className="q1cal-scroll">
              <div className="q1cal-grid" role="table" aria-label="Programme activity by week commencing">
                <div className="q1cal-gh" style={{ gridRow: "1 / span 2", textAlign: "left", padding: "0 20px", display: "flex", alignItems: "center", borderLeft: 0 }}>Programme / week commencing</div>
                {MONTHS.map((m, i) => (
                  <div key={m.name} className="q1cal-gh" style={{ gridColumn: `span ${m.weeks}`, gridRow: 1 }}>{m.name.slice(0, 3).toUpperCase()}</div>
                ))}
                {WEEKS.map((w, i) => <div key={i} className="q1cal-gw" style={{ gridRow: 2 }}>{w}</div>)}
                {PROGRAMMES.map((p, r) => (
                  <Fragment key={p.name}>
                    <div className={`q1cal-gp ${weekRow(r)}`} style={{ gridRow: r + 3, gridColumn: 1 }}>{p.name}</div>
                    {WEEKS.map((_, c) => <div key={c} className={`q1cal-gc ${weekRow(r)}`} style={{ gridRow: r + 3, gridColumn: c + 2 }} />)}
                    <div
                      className={`q1cal-bar ${p.tbc ? "tbc" : r % 2 === 0 ? "navy" : "gold"}`}
                      style={{ gridRow: r + 3, gridColumn: `${p.weeks[0] + 2} / ${p.weeks[1] + 3}`, zIndex: 1 }}
                    >{p.tbc ? "March intake (TBC)" : null}</div>
                  </Fragment>
                ))}
              </div>
            </div>
            <div className="q1cal-legend"><b style={{ background: "#142d4e" }} /><b style={{ background: "#c8a65a" }} /> Active programme weeks</div>
            <p className="q1cal-foot">All programmes are planned to start in Q1. Agile continues into April. Dates and times are provisional.</p>
          </section>
        </div>

        {hasCohorts && (
          <section className="py-12" aria-labelledby="cohort-heading">
            <div className="q1cal-wrap">
              <span className="htb20-page-label">Confirmed cohorts</span>
              <h2 id="cohort-heading" className="text-3xl font-normal text-[#142d4e] mt-3 mb-6">Confirmed cohort dates, times and fees</h2>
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

        <div className="q1cal-foot-band">
          <div className="q1cal-wrap">
            <p>Learn. Build. Apply.</p>
            <a href="/training-calendar">academy.htbconsults.com/training-calendar</a>
          </div>
        </div>
      </main>
    </div>
  </Layout>
  );
};

export default TrainingCalendar;
