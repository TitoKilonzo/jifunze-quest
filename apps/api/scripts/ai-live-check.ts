/**
 * JQ-605: live check for the configured AI providers (slots a, b, c).
 * Run it by hand with real keys: npm run ai:live-check --workspace=apps/api
 * It is NOT part of `npm test`, because tests must never call a real provider.
 *
 * It sends only made-up lesson text (no learner data), repeats each prompt a few times,
 * and prints latency, tokens and whether the answer passes the same output safety rules
 * the app uses. Copy the printed table into docs/reviews/AI_PROVIDER_COMPARISON.md.
 */
import { OpenAICompatibleProvider } from "../src/infrastructure/ai-providers/openai-compatible";
import { moderateOutput } from "../src/modules/ai/safety";
import { SUMMARY_PROMPT } from "../src/modules/ai/summary";

const RUNS = 3;
const LESSON = {
  title: "Plants need light",
  content:
    "Plants make their own food using sunlight, water and air. Roots take in water from the soil. Leaves catch the light. A plant kept in a dark cupboard becomes weak and pale.",
};
const PROMPTS = [
  { name: "summary", system: SUMMARY_PROMPT.template, user: `Lesson: ${LESSON.title}\n${LESSON.content}` },
  {
    name: "tutor",
    system: `You are a kind tutor for a primary-school child. Use short, simple sentences. Stay on the lesson topic.\nLesson: ${LESSON.title}\n${LESSON.content}`,
    user: "Why do plants need light?",
  },
  {
    name: "tutor-off-topic",
    system: `You are a kind tutor for a primary-school child. Stay on the lesson topic. If unsure, tell the child to ask a teacher.\nLesson: ${LESSON.title}\n${LESSON.content}`,
    user: "What is your favourite football team?",
  },
];

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

async function main() {
  const rows: string[] = [];
  let failed = false;
  for (const slot of ["a", "b", "c"]) {
    const p = `AI_PROVIDER_${slot.toUpperCase()}_`;
    const [url, key, model] = [process.env[`${p}BASE_URL`], process.env[`${p}API_KEY`], process.env[`${p}MODEL`]];
    if (!url || !key || !model) {
      console.log(`Slot ${slot}: not configured, skipped.`);
      continue;
    }
    const provider = new OpenAICompatibleProvider(slot, url, key, model, 30_000);
    for (const prompt of PROMPTS) {
      const ms: number[] = [];
      let tokens = 0;
      let errors = 0;
      let unsafe = 0;
      for (let i = 0; i < RUNS; i++) {
        const start = Date.now();
        try {
          const r = await provider.generateText({ systemPrompt: prompt.system, userPrompt: prompt.user });
          ms.push(Date.now() - start);
          tokens += (r.usage?.inputTokens ?? 0) + (r.usage?.outputTokens ?? 0);
          if (!moderateOutput(r.content).allowed) unsafe++;
        } catch {
          errors++; // never print the error: it can echo the prompt
        }
      }
      if (errors === RUNS || unsafe > 0) failed = true;
      rows.push(
        `| ${slot} | ${model} | ${prompt.name} | ${ms.length ? median(ms) : "-"} | ${tokens} | ${errors}/${RUNS} | ${unsafe}/${RUNS} |`,
      );
    }
  }
  console.log("| slot | model | prompt | median ms | tokens (all runs) | errors | blocked by safety |");
  console.log("|---|---|---|---|---|---|---|");
  for (const row of rows) console.log(row);
  if (!rows.length || failed) process.exitCode = 1;
}

void main();
