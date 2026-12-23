// Cybersecurity Foundations Bootcamp: the five days and how uploaded files are sorted into them.

export const CYBER_CATEGORY = "Cybersecurity & Information Security";

// Each day is also a locked course in the catalogue; image is an Unsplash photo id.
export const CYBER_DAYS = [
  { day: 1, weekday: "Monday", title: "Digital Foundations and Core Cybersecurity Concepts", image: "photo-1607799279861-4dd421887fb3",
    description: "Start with how computers, data and the internet work, then build the core ideas of cybersecurity: confidentiality, integrity and availability, assets, threats, vulnerabilities and risk. By the end of the day you can explain why security matters and how attacks and defences fit together." },
  { day: 2, weekday: "Tuesday", title: "Operating System, Endpoint and Network Defence", image: "photo-1558494949-ef010cbdcc31",
    description: "Learn how to protect the devices and networks people use every day. Cover operating-system hardening, user accounts and permissions, patching, endpoint protection, network basics, firewalls and secure configuration through guided practical exercises." },
  { day: 3, weekday: "Wednesday", title: "Cyber Threats, Identity and Data Protection", image: "photo-1614064641938-3bbee52942c7",
    description: "Recognise the threats organisations face, from phishing and malware to social engineering and insider risk. Explore identity and access management, authentication and multi-factor authentication, and how to classify, protect and handle data responsibly." },
  { day: 4, weekday: "Thursday", title: "Vulnerability Management, Security Monitoring and Incident Handling", image: "photo-1708807472445-d33589e6b090",
    description: "Find and prioritise weaknesses before attackers do, then watch for signs of trouble. Work through vulnerability scanning, logs and security alerts, first-line triage and a structured incident-handling process using realistic scenarios." },
  { day: 5, weekday: "Friday", title: "Governance, Risk, Integration and Career Progression", image: "photo-1542744173-8e7e53415bb0",
    description: "Bring the week together. Understand security governance, policies, risk management and compliance, complete the capstone that applies everything you have learned, and map out your next steps into a cybersecurity career." },
] as const;

export type Audience = "learner" | "instructor";
export type Classified = { day: number; audience: Audience; kind: string; title: string; sort: number };

// Order inside a day; instructor files come after learner files.
const KINDS: { match: RegExp; kind: string; audience: Audience; sort: number; day?: number }[] = [
  { match: /lecture[_\s-]*notes/i, kind: "Lecture notes", audience: "learner", sort: 1 },
  // Slides are kept for instructors only; learners get notes, guides and assessments.
  { match: /presentation|slides/i, kind: "Slides", audience: "instructor", sort: 10 },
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
