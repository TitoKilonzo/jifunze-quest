import type { AIProvider } from "../../infrastructure/ai-providers/types";
import { AppError } from "../../shared/errors";

/** Try each provider in the route order; fall back when one fails. */
export async function withFallback<T>(
  registry: Map<string, AIProvider>,
  route: string,
  call: (p: AIProvider) => Promise<T>,
): Promise<{ result: T; provider: AIProvider }> {
  for (const name of route.split(",").map((s) => s.trim())) {
    const provider = registry.get(name);
    if (!provider) continue;
    try {
      return { result: await call(provider), provider };
    } catch (err) {
      console.warn(`[ai] provider ${name} failed:`, err instanceof Error ? err.message : "unknown");
    }
  }
  throw new AppError(503, "AI_UNAVAILABLE", "The helper is not available right now. Please try again later.");
}
