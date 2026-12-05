import { describe, expect, it } from "vitest";
import { classifyMaterial } from "../../server/lib/cyberCourse";

describe("classifyMaterial", () => {
  it("sorts learner files into their day", () => {
    expect(classifyMaterial("Day_1_Lecture_Notes.pdf")).toMatchObject({ day: 1, audience: "learner", kind: "Lecture notes" });
    expect(classifyMaterial("Day_3_Presentation.pptx")).toMatchObject({ day: 3, audience: "learner", kind: "Slides" });
    expect(classifyMaterial("Day_4_Student_Practical_Guide.pdf")).toMatchObject({ day: 4, audience: "learner", kind: "Practical guide" });
    expect(classifyMaterial("Day_2_Assessment_Document.pdf")).toMatchObject({ day: 2, audience: "learner", kind: "Assessment" });
    expect(classifyMaterial("Capstone_Learner_Evidence_Pack.docx")).toMatchObject({ day: 5, audience: "learner" });
  });

  it("keeps instructor files and anything unrecognised away from learners", () => {
    for (const name of [
      "Day_1_Assessment_Instructor_Marking_Guide.docx", "Day_5_Instructor_Practical_Guide.docx",
      "Capstone_Facilitator_Guide.docx", "Capstone_Assessment_Rubric.docx",
      "README_Package_Guide_and_Instructor_Instructions.docx", "Final_Quality_Assurance_Report.docx", "Day_9_Notes.pdf",
    ]) {
      expect(classifyMaterial(name).audience, name).toBe("instructor");
    }
    expect(classifyMaterial("Day_1_Assessment_Instructor_Marking_Guide.docx").day).toBe(1);
  });
});
