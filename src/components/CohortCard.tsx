import { CalendarDays, Clock3, MapPin, UserRound, Timer, Tag } from "lucide-react";
import { cohortDuration, cohortFee, formatDate, spacesText, STATUS_LABEL, type Cohort } from "@/hooks/use-cohorts";

interface Props {
  cohort: Cohort;
  showCourse?: boolean;
  action?: React.ReactNode;
}

/** One cohort: dates, session times, delivery, tutor, places left and a registration action. */
const CohortCard = ({ cohort: c, showCourse = false, action }: Props) => {
  const where = c.venue || c.delivery_method;
  return (
    <article className="border bg-white p-5" style={{ borderColor: "#dce2e8" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {showCourse && <p className="text-xs uppercase tracking-wide text-[#82642c] mb-1">{c.course_category}</p>}
          <h3 className="text-lg text-[#142d4e] font-medium leading-snug">{showCourse ? c.course_title : c.name}</h3>
          {showCourse && <p className="text-sm text-[#596779]">{c.name}</p>}
        </div>
        <span
          className="px-2.5 py-1 text-xs font-medium border"
          style={{
            borderColor: c.effective_status === "open" ? "#2f7d4f" : "#c7cfd8",
            color: c.effective_status === "open" ? "#2f7d4f" : "#596779",
          }}
        >
          {STATUS_LABEL[c.effective_status]}
        </span>
      </div>

      <ul className="mt-4 space-y-2 text-sm text-[#3d4b5c]">
        <li className="flex gap-2"><CalendarDays size={16} className="mt-0.5 shrink-0 text-[#82642c]" aria-hidden="true" />
          <span>{formatDate(c.start_date)}{c.end_date ? ` to ${formatDate(c.end_date)}` : ""}</span></li>
        {cohortDuration(c) && (
          <li className="flex gap-2"><Timer size={16} className="mt-0.5 shrink-0 text-[#82642c]" aria-hidden="true" />
            <span>Duration: {cohortDuration(c)}</span></li>
        )}
        {(c.session_days || c.session_time) && (
          <li className="flex gap-2"><Clock3 size={16} className="mt-0.5 shrink-0 text-[#82642c]" aria-hidden="true" />
            <span>{[c.session_days, c.session_time].filter(Boolean).join(", ")}{c.timezone ? ` (${c.timezone})` : ""}</span></li>
        )}
        <li className="flex gap-2"><Tag size={16} className="mt-0.5 shrink-0 text-[#82642c]" aria-hidden="true" />
          <span>Fee: <strong className="text-[#142d4e]">{cohortFee(c)}</strong></span></li>
        {where && (
          <li className="flex gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-[#82642c]" aria-hidden="true" /><span>{where}</span></li>
        )}
        {c.tutor_name && (
          <li className="flex gap-2"><UserRound size={16} className="mt-0.5 shrink-0 text-[#82642c]" aria-hidden="true" /><span>{c.tutor_name}</span></li>
        )}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4" style={{ borderColor: "#e8ecf0" }}>
        <div className="text-sm">
          <strong className="text-[#142d4e]">{spacesText(c)}</strong>
          {!c.can_register && c.effective_status !== "full" && c.availability_note && (
            <span className="block text-xs text-[#596779]">{c.availability_note}</span>
          )}
          {c.can_register && c.registration_closes && (
            <span className="block text-xs text-[#596779]">Registration closes {formatDate(c.registration_closes)}</span>
          )}
        </div>
        {action}
      </div>
    </article>
  );
};

export default CohortCard;
