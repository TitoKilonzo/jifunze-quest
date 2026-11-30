import type { AIProvider, AIRequest } from "./types";

/** Offline provider for development and tests. It is NOT an AI model. */
export class MockProvider implements AIProvider {
  readonly name = "mock";
  readonly model = "mock-1";
  async generateText(_request: AIRequest) {
    return {
      content:
        "(Practice tutor - no AI model is connected yet.) Read the lesson once more. Which part would you like to talk about with your teacher?",
      provider: this.name,
      model: this.model,
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  }
  async generateStructured<T>(request: AIRequest, schema: { parse(v: unknown): T }) {
    const sample = {
      questions: [
        {
          content: "[MOCK DRAFT] When should we wash our hands?",
          options: ["Before eating", "Never"],
          correctIndex: 0,
        },
      ],
    };
    const base = await this.generateText(request);
    return { ...base, content: JSON.stringify(sample), data: schema.parse(sample) };
  }
}
