import { AppError } from "../../shared/errors";

/**
 * Pure server-side scoring. To add a question type (ORDERING, IMAGE, AUDIO):
 * add a case here, a schema in @jq/validation, and a renderer in the web app.
 */
export interface ScorableQuestion {
  id: string;
  questionType: string;
  answerKey: unknown;
  options: { key: string; side: string | null }[];
}
export type Answer = { choice: string } | { pairs: Record<string, string> } | { order: string[] };

const invalid = (msg: string) => new AppError(400, "INVALID_RESPONSE", msg);

/** Returns a fraction from 0 to 1. */
export function scoreQuestion(q: ScorableQuestion, answer: Answer): number {
  const keys = (side: string | null) => new Set(q.options.filter((o) => o.side === side).map((o) => o.key));

  switch (q.questionType) {
    case "MULTIPLE_CHOICE":
    case "TRUE_FALSE":
    case "IMAGE":
    case "AUDIO": {
      if (!("choice" in answer) || !keys(null).has(answer.choice)) throw invalid("Choose one of the options");
      return answer.choice === (q.answerKey as { correct: string }).correct ? 1 : 0;
    }
    case "MATCHING": {
      if (!("pairs" in answer)) throw invalid("Match every item");
      const prompts = keys("PROMPT");
      const targets = keys("TARGET");
      const entries = Object.entries(answer.pairs);
      const used = new Set(entries.map(([, t]) => t));
      if (
        entries.length !== prompts.size ||
        used.size !== entries.length ||
        !entries.every(([p, t]) => prompts.has(p) && targets.has(t))
      )
        throw invalid("Match every item to a different answer");
      const correct = (q.answerKey as { pairs: Record<string, string> }).pairs;
      return entries.filter(([p, t]) => correct[p] === t).length / prompts.size;
    }
    case "ORDERING": {
      if (!("order" in answer)) throw invalid("Put every item in order");
      const options = keys(null);
      if (
        answer.order.length !== options.size ||
        new Set(answer.order).size !== answer.order.length ||
        !answer.order.every((key) => options.has(key))
      ) {
        throw invalid("Put every item in order");
      }
      const correct = (q.answerKey as { order: string[] }).order;
      return answer.order.filter((key, index) => correct[index] === key).length / correct.length;
    }
    default:
      throw new AppError(501, "NOT_IMPLEMENTED", `Scoring for ${q.questionType} is not built yet (JQ-304)`);
  }
}

export function scoreActivity(questions: ScorableQuestion[], answers: Map<string, Answer>) {
  if (!questions.length || answers.size !== questions.length || !questions.every((q) => answers.has(q.id))) {
    throw invalid("Answer every question exactly once");
  }
  const perQuestion = questions.map((q) => ({ questionId: q.id, fraction: scoreQuestion(q, answers.get(q.id)!) }));
  const score = Math.round((perQuestion.reduce((s, p) => s + p.fraction, 0) / questions.length) * 100);
  return { score, perQuestion };
}
