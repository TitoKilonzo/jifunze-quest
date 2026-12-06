import { describe, expect, it } from "vitest";
import { buildStarterCurriculum } from "../../../prisma/seed/content/starter-curriculum";

// Learning areas as listed for Kenya's CBC after the 2023 rationalisation. Indigenous Language
// (Grades 1-3) is left out on purpose: it depends on each community's language.
const EXPECTED: Record<number, string[]> = {
  ...Object.fromEntries(
    [1, 2, 3].map((g) => [g, ["English Language Activities", "Kiswahili Language Activities", "Mathematical Activities", "Religious Education Activities", "Environmental Activities", "Creative Activities"]]),
  ),
  ...Object.fromEntries(
    [4, 5, 6].map((g) => [g, ["English", "Kiswahili", "Mathematics", "Religious Education", "Science and Technology", "Social Studies", "Agriculture and Nutrition", "Creative Arts"]]),
  ),
  ...Object.fromEntries(
    [7, 8, 9].map((g) => [g, ["English", "Kiswahili", "Mathematics", "Religious Education", "Integrated Science", "Social Studies", "Agriculture and Nutrition", "Pre-Technical Studies", "Creative Arts and Sports"]]),
  ),
};

describe("starter curriculum", () => {
  const data = buildStarterCurriculum();

  it("covers every grade 1 to 9 with the expected learning areas", () => {
    expect(data.grades.map((g) => g.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const grade of data.grades) {
      expect(grade.learningAreas.map((a) => a.name).sort()).toEqual([...EXPECTED[grade.level]!].sort());
    }
  });

  it("gives every learning area a lesson with a checkable quiz", () => {
    for (const grade of data.grades)
      for (const area of grade.learningAreas) {
        const lessons = area.strands.flatMap((s) => s.subStrands.flatMap((ss) => ss.outcomes.flatMap((o) => o.lessons)));
        expect(lessons.length, `${grade.level} ${area.name}`).toBeGreaterThan(0);
        for (const lesson of lessons) {
          expect(lesson.content.length).toBeGreaterThan(40);
          for (const activity of lesson.activities)
            for (const q of activity.questions) {
              if (q.type === "MATCHING") continue; // answered by pairs, not by one key
              const keys = q.options.map((o) => o.key);
              expect(keys).toContain((q.answer as { correct: string }).correct);
              expect(new Set(q.options.map((o) => o.content)).size, q.content).toBe(q.options.length);
            }
        }
      }
  });

  it("spreads the right answer across positions and uses no official-looking codes", () => {
    const positions = new Set<string>();
    const codes: string[] = [];
    for (const grade of data.grades)
      for (const area of grade.learningAreas)
        for (const strand of area.strands) {
          codes.push(strand.code, ...strand.subStrands.flatMap((s) => [s.code, ...s.outcomes.map((o) => o.code)]));
          for (const l of strand.subStrands.flatMap((s) => s.outcomes.flatMap((o) => o.lessons)))
            for (const q of l.activities.flatMap((a) => a.questions).filter((x) => x.type !== "MATCHING")) positions.add((q.answer as { correct: string }).correct);
        }
    expect([...positions].filter((p) => ['a', 'b', 'c'].includes(p)).length).toBe(3);
    expect(codes.every((c) => c.startsWith("JQ-"))).toBe(true);
    expect(new Set(codes).size).toBe(codes.length);
    expect(data.sourceNote).toMatch(/UNVERIFIED/);
  });
});
