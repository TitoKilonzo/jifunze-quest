import { z } from "zod";

/**
 * JQ-611: cost estimates. Prices are configuration, not code, because providers change them.
 * AI_PRICING_JSON maps "provider/model" to US dollars per 1 million tokens, for example:
 *   {"openai/gpt-4o-mini":{"inputPer1M":0.15,"outputPer1M":0.6}}
 * A model with no price is estimated at 0 and shown as "no price set" in the usage report.
 */
const priceSchema = z.object({ inputPer1M: z.number().min(0), outputPer1M: z.number().min(0) });
export const pricingSchema = z.record(z.string(), priceSchema);
export type Pricing = z.infer<typeof pricingSchema>;

export function parsePricing(json: string): Pricing {
  if (!json.trim()) return {};
  return pricingSchema.parse(JSON.parse(json));
}

export const modelKey = (provider: string, model: string) => `${provider}/${model}`;

/** Returns dollars, rounded to 6 decimal places to match the cost_estimate column. */
export function estimateCost(
  pricing: Pricing,
  key: string,
  usage: { inputTokens: number; outputTokens: number },
): number {
  const price = pricing[key];
  if (!price) return 0;
  const dollars = (usage.inputTokens * price.inputPer1M + usage.outputTokens * price.outputPer1M) / 1_000_000;
  return Math.round(dollars * 1_000_000) / 1_000_000;
}
