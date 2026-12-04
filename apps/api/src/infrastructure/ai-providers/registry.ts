import { env } from "../../config/env";
import { MockProvider } from "./mock";
import { OpenAICompatibleProvider } from "./openai-compatible";
import type { AIProvider } from "./types";

/** Slots a, b (primary) and c (fallback) are configured only by environment variables. */
export function buildRegistry(source: NodeJS.ProcessEnv = process.env): Map<string, AIProvider> {
  const registry = new Map<string, AIProvider>();
  if (env.NODE_ENV !== "production") registry.set("mock", new MockProvider());
  for (const slot of ["a", "b", "c"]) {
    const p = `AI_PROVIDER_${slot.toUpperCase()}_`;
    const [url, key, model] = [source[`${p}BASE_URL`], source[`${p}API_KEY`], source[`${p}MODEL`]];
    if (url && key && model) {
      const name = source[`${p}NAME`] || slot;
      registry.set(slot, new OpenAICompatibleProvider(name, url, key, model));
    }
  }
  return registry;
}
