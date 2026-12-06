/** [question, correct answer, wrong answer, wrong answer] */
export type Q = readonly [string, string, string, string];
export interface StarterLesson {
  area: string;
  title: string;
  content: string;
  questions: readonly Q[];
}
export const lesson = (area: string, title: string, content: string, ...questions: Q[]): StarterLesson => ({
  area,
  title,
  content,
  questions,
});

export const LOWER = {
  english: "English Language Activities",
  kiswahili: "Kiswahili Language Activities",
  maths: "Mathematical Activities",
  religious: "Religious Education Activities",
  environment: "Environmental Activities",
  creative: "Creative Activities",
};
export const UPPER = {
  english: "English",
  kiswahili: "Kiswahili",
  maths: "Mathematics",
  religious: "Religious Education",
  science: "Science and Technology",
  social: "Social Studies",
  agriculture: "Agriculture and Nutrition",
  creative: "Creative Arts",
};
export const JUNIOR = {
  english: "English",
  kiswahili: "Kiswahili",
  maths: "Mathematics",
  religious: "Religious Education",
  science: "Integrated Science",
  social: "Social Studies",
  agriculture: "Agriculture and Nutrition",
  pretech: "Pre-Technical Studies",
  creative: "Creative Arts and Sports",
};
