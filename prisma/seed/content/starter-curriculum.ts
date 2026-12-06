import { readFileSync } from "node:fs";
import { curriculumImportSchema, type CurriculumImport } from "../../../packages/validation/src/index";
import { LOWER_PRIMARY } from "./starter-lower";
import { UPPER_PRIMARY } from "./starter-upper";
import { JUNIOR_SCHOOL } from "./starter-junior";
import type { StarterLesson } from "./starter-types";

export const STARTER_SOURCE_NOTE =
  "Starter content v0.2.0, written by the Jifunze Quest team. UNVERIFIED: a teacher must review it before classroom use. " +
  "It is not checked against official KICD curriculum designs. JQ- codes are internal labels, not official codes.";

const code = (value: string) =>
  value
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 3)
    .toUpperCase();

function question(q: StarterLesson["questions"][number], rotate: number) {
  const [content, right, wrongA, wrongB] = q;
  const order = [wrongA, wrongB];
  order.splice(rotate % 3, 0, right);
  const keys = ["a", "b", "c"];
  return {
    type: "MULTIPLE_CHOICE" as const,
    content,
    options: order.map((text, i) => ({ key: keys[i]!, content: text })),
    answer: { correct: keys[order.indexOf(right)]! },
  };
}

/** Grade 1 Environmental Activities comes from the hand-written file; everything else from the lesson tables. */
export function buildStarterCurriculum(): CurriculumImport {
  const base = JSON.parse(readFileSync(new URL("./grade1-demo.json", import.meta.url), "utf8")) as CurriculumImport;
  const tables: Record<number, StarterLesson[]> = { ...LOWER_PRIMARY, ...UPPER_PRIMARY, ...JUNIOR_SCHOOL };

  const grades = new Map(base.grades.map((g) => [g.level, g]));
  for (const [levelText, lessons] of Object.entries(tables)) {
    const level = Number(levelText);
    const grade = grades.get(level) ?? { level, learningAreas: [] };
    grades.set(level, grade);
    lessons.forEach((entry, index) => {
      const tag = `JQ-G${level}-${code(entry.area)}`;
      let area = grade.learningAreas.find((a) => a.name === entry.area);
      if (!area) {
        area = { name: entry.area, strands: [] };
        grade.learningAreas.push(area);
      }
      area.strands.push({
        code: `${tag}-S${area.strands.length + 1}`,
        title: entry.title,
        subStrands: [
          {
            code: `${tag}-SS${area.strands.length + 1}`,
            title: entry.title,
            outcomes: [
              {
                code: `${tag}-${String(area.strands.length + 1).padStart(2, "0")}`,
                description: `Starter lesson: ${entry.title}`,
                lessons: [
                  {
                    title: entry.title,
                    content: entry.content,
                    activities: [
                      {
                        title: `Check: ${entry.title}`,
                        type: "MULTIPLE_CHOICE",
                        passMark: 60,
                        maxAttempts: 3,
                        xpReward: 10,
                        questions: entry.questions.map((q, i) => question(q, index + i)),
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      });
    });
  }

  const text = JSON.stringify({
    name: "Jifunze Quest Starter Curriculum",
    version: "0.2.0",
    sourceNote: STARTER_SOURCE_NOTE,
    grades: [...grades.values()].sort((a, b) => a.level - b.level),
  }).replaceAll("DEMO-", "JQ-");
  return curriculumImportSchema.parse(JSON.parse(text));
}
