import type { AIProvider } from "../../infrastructure/ai-providers/types";
import { AppError } from "../../shared/errors";
import { logger, serializeError } from "../../infrastructure/logging/logger";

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
      // Provider error messages can echo the prompt, so only the error type and code are logged.
      logger.warn("AI provider failed", { provider: name, error: serializeError(err) });
    }
  }
  throw new AppError(503, "AI_UNAVAILABLE", "The helper is not available right now. Please try again later.");
}

/** The first provider in the route that is actually configured, or undefined. */
export function firstProvider(registry: Map<string, AIProvider>, route: string): AIProvider | undefined {
  for (const name of route.split(",").map((x) => x.trim())) {
    const provider = registry.get(name);
    if (provider) return provider;
  }
  return undefined;
}
