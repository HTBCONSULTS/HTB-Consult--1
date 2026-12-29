/** Planned Q1 2027 programme calendar. Dates and times are provisional until cohorts are confirmed. */
export interface PlannedProgramme {
  name: string;
  /** Card date label, e.g. "18 January" */
  start: string;
  dates: string;
  duration: string;
  days: string;
  time: string[];
  /** Week-commencing columns (0-based index into WEEKS) the programme is active, inclusive */
  weeks: [number, number];
  tbc?: boolean;
}

export const MONTHS = [
  { name: "January", weeks: 2 },
  { name: "February", weeks: 4 },
  { name: "March", weeks: 5 },
  { name: "April", weeks: 2 },
] as const;

export const WEEKS = ["18", "25", "1", "8", "15", "22", "1", "8", "15", "22", "29", "5", "12"] as const;

export const PROGRAMMES: PlannedProgramme[] = [
  { name: "Business Analysis & Digital Transformation", start: "18 January", dates: "18 Jan - 28 Feb", duration: "6 weeks", days: "Mon & Wed", time: ["18:00-20:00"], weeks: [0, 5] },
  { name: "Cybersecurity & Information Security", start: "25 January", dates: "25 Jan - 7 Feb", duration: "2 weeks", days: "Tue, Thu & Sat*", time: ["Tue/Thu 18:00-20:00", "Sat time TBC*"], weeks: [1, 2] },
  { name: "Artificial Intelligence & Emerging Technologies", start: "1 February", dates: "1 Feb - 14 Mar", duration: "6 weeks", days: "Fri & Sat", time: ["Fri 18:00-20:00", "Sat 10:00-12:00"], weeks: [2, 7] },
  { name: "Process Improvement & Change Management", start: "8 February", dates: "8 Feb - 7 Mar", duration: "4 weeks", days: "Tue & Thu", time: ["18:00-20:00"], weeks: [3, 6] },
  { name: "Leadership & Professional Development", start: "DATE TO BE CONFIRMED", dates: "March (TBC)", duration: "TBC", days: "To be confirmed", time: ["To be confirmed"], weeks: [6, 10], tbc: true },
  { name: "Agile, Product & Project Management", start: "22 March", dates: "22 Mar - 18 Apr", duration: "4 weeks", days: "Tue & Thu", time: ["18:00-20:00"], weeks: [9, 12] },
];

/** Cards in the order shown: one column per month. */
export const MONTH_CARDS: { month: string; items: string[] }[] = [
  { month: "January", items: ["Business Analysis & Digital Transformation", "Cybersecurity & Information Security"] },
  { month: "February", items: ["Artificial Intelligence & Emerging Technologies", "Process Improvement & Change Management"] },
  { month: "March", items: ["Leadership & Professional Development", "Agile, Product & Project Management"] },
];
