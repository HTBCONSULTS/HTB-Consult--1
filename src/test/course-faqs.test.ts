import { describe, it, expect } from "vitest";
import { faqsToText, textToFaqs } from "@/lib/courseFaqs";

describe("course FAQ text format", () => {
  it("round-trips questions and answers", () => {
    const faqs = [{ question: "Do I need experience?", answer: "No." }, { question: "Cost?", answer: "See price | per cohort" }];
    expect(textToFaqs(faqsToText(faqs))).toEqual(faqs);
  });
  it("skips blank, malformed or half-filled lines", () => {
    expect(textToFaqs("\nno separator\n | only answer\nonly question |\nQ | A")).toEqual([{ question: "Q", answer: "A" }]);
  });
});
