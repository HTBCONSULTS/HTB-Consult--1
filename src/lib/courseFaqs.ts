export interface Faq {
  question: string;
  answer: string;
}

/** FAQs are edited as plain text, one per line: "Question | Answer". */
export const faqsToText = (faqs: Faq[] = []) => faqs.map((f) => `${f.question} | ${f.answer}`).join("\n");

export const textToFaqs = (text: string): Faq[] =>
  text
    .split("\n")
    .map((line) => {
      const i = line.indexOf("|");
      return i < 0 ? null : { question: line.slice(0, i).trim(), answer: line.slice(i + 1).trim() };
    })
    .filter((f): f is Faq => !!f && !!f.question && !!f.answer);
