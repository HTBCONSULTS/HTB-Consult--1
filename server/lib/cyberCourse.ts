// Cybersecurity Foundations Bootcamp: the five days and how uploaded files are sorted into them.

export const CYBER_DAYS = [
  { day: 1, weekday: "Monday", title: "Digital Foundations and Core Cybersecurity Concepts" },
  { day: 2, weekday: "Tuesday", title: "Operating System, Endpoint and Network Defence" },
  { day: 3, weekday: "Wednesday", title: "Cyber Threats, Identity and Data Protection" },
  { day: 4, weekday: "Thursday", title: "Vulnerability Management, Security Monitoring and Incident Handling" },
  { day: 5, weekday: "Friday", title: "Governance, Risk, Integration and Career Progression" },
] as const;

export type Audience = "learner" | "instructor";
export type Classified = { day: number; audience: Audience; kind: string; title: string; sort: number };

// Order inside a day; instructor files come after learner files.
const KINDS: { match: RegExp; kind: string; audience: Audience; sort: number; day?: number }[] = [
  { match: /lecture[_\s-]*notes/i, kind: "Lecture notes", audience: "learner", sort: 1 },
  { match: /presentation|slides/i, kind: "Slides", audience: "learner", sort: 2 },
  { match: /student[_\s-]*practical/i, kind: "Practical guide", audience: "learner", sort: 3 },
  { match: /assessment[_\s-]*document/i, kind: "Assessment", audience: "learner", sort: 4 },
  { match: /capstone[_\s-]*learner/i, kind: "Capstone evidence pack", audience: "learner", sort: 5, day: 5 },
  { match: /instructor[_\s-]*practical/i, kind: "Instructor practical guide", audience: "instructor", sort: 11 },
  { match: /marking[_\s-]*guide/i, kind: "Marking guide", audience: "instructor", sort: 12 },
  { match: /capstone[_\s-]*(assessment[_\s-]*)?rubric/i, kind: "Capstone rubric", audience: "instructor", sort: 13, day: 5 },
  { match: /capstone[_\s-]*facilitator/i, kind: "Capstone facilitator guide", audience: "instructor", sort: 14, day: 5 },
];

/**
 * Works out day, audience and label from a file name such as "Day_3_Lecture_Notes.pdf".
 * Anything not recognised goes to the course-wide instructor pack (day 0), so nothing
 * unknown is ever shown to learners by accident.
 */
export function classifyMaterial(filename: string): Classified {
  const base = filename.replace(/^.*[\\/]/, "").replace(/\.[a-z0-9]+$/i, "");
  // "\b" would fail on "Day_1_..." because "_" counts as a word character.
  const dayMatch = base.match(/day[_\s-]*([1-5])(?![0-9])/i);
  const rule = KINDS.find(k => k.match.test(base));
  const day = rule?.day ?? (dayMatch ? Number(dayMatch[1]) : 0);
  if (!rule || day === 0) {
    return { day: 0, audience: "instructor", kind: "Instructor pack", title: base.replace(/[_-]+/g, " ").trim(), sort: 20 };
  }
  const title = rule.day ? rule.kind : `Day ${day} ${rule.kind.toLowerCase()}`;
  return { day, audience: rule.audience, kind: rule.kind, title, sort: rule.sort };
}

export const ALLOWED_EXTENSIONS = /\.(pdf|docx|pptx|xlsx)$/i;

export const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
