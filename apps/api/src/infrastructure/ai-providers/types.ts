import type { ZodType } from "zod";

export interface AIRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}
export interface AIResponse {
  content: string;
  provider: string;
  model: string;
  usage?: { inputTokens: number; outputTokens: number };
}
export interface StructuredResponse<T> extends AIResponse {
  data: T;
}
/** Business modules use only this interface, never a vendor SDK. */
export interface AIProvider {
  readonly name: string;
  readonly model: string;
  generateText(request: AIRequest): Promise<AIResponse>;
  /** Returns usage metadata too, which the blueprint requires us to store. */
  generateStructured<T>(request: AIRequest, schema: ZodType<T>): Promise<StructuredResponse<T>>;
}
