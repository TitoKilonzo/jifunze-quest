/**
 * BASIC guards only. They catch obvious emails, phone numbers and the learner's own
 * name. They are NOT content moderation. JQ-610 must be done before a real
 * AI provider is switched on for children.
 */
export function redact(text: string, knownNames: string[] = []): string {
  let out = text.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[removed]").replace(/\+?\d[\d\s-]{7,}\d/g, "[removed]");
  for (const part of knownNames.flatMap((n) => n.split(/\s+/)).filter((p) => p.length > 2)) {
    const safe = part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`\\b${safe}\\b`, "gi"), "[removed]");
  }
  return out;
}

export const asksForPersonalInfo = (reply: string) =>
  /\b(what('?s| is) your|tell me your|send me your)\b.{0,40}\b(name|address|phone|number|password|school|photo|age)\b/i.test(
    reply,
  );
