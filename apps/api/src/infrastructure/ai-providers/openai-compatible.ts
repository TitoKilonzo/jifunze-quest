import type { ZodType } from "zod";
import type { AIProvider, AIRequest, AIResponse } from "./types";

/**
 * Generic adapter for any vendor that offers an OpenAI-style /chat/completions
 * endpoint. No vendor has been chosen, and this has not been run against a live one.
 * A vendor with a different API gets its own class implementing AIProvider.
 */
export class OpenAICompatibleProvider implements AIProvider {
  constructor(
    readonly name: string,
    private baseUrl: string,
    private apiKey: string,
    readonly model: string,
    private timeoutMs = 15_000,
  ) {}

  async generateText(r: AIRequest): Promise<AIResponse> {
    const res = await fetch(`${this.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(this.timeoutMs),
      body: JSON.stringify({
        model: this.model,
        temperature: r.temperature ?? 0.3,
        max_tokens: r.maxTokens ?? 400,
        messages: [
          { role: "system", content: r.systemPrompt },
          { role: "user", content: r.userPrompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`${this.name} responded ${res.status}`);
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens: number; completion_tokens: number };
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new Error(`${this.name} returned no content`);
    return {
      content,
      provider: this.name,
      model: this.model,
      usage: json.usage && { inputTokens: json.usage.prompt_tokens, outputTokens: json.usage.completion_tokens },
    };
  }

  async generateStructured<T>(r: AIRequest, schema: ZodType<T>) {
    const res = await this.generateText({ ...r, systemPrompt: `${r.systemPrompt}\nReply with JSON only.` });
    const text = res.content.replace(/^\s*```(?:json)?|```\s*$/g, "");
    return { ...res, data: schema.parse(JSON.parse(text)) };
  }
}
