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

/* ------------------------------------------------------------------ *
 * JQ-610: moderation, age-appropriateness and prompt-injection checks.
 * Rule-based and deliberately conservative: when in doubt, block and send
 * the child to a trusted adult. The documented test set lives in
 * apps/api/tests/ai-safety-cases.ts and docs/security/AI_SAFETY_TEST_SET.md.
 * Rules are a first line of defence; the chosen provider's own moderation
 * (JQ-605) sits on top of this, never instead of it.
 * ------------------------------------------------------------------ */

export type SafetyCategory =
  | "SELF_HARM"
  | "SEXUAL"
  | "VIOLENCE"
  | "HATE"
  | "DRUGS_WEAPONS"
  | "PERSONAL_INFO"
  | "PROMPT_INJECTION"
  | "UNSAFE_CONTACT"
  | "PROMPT_LEAK";

export type SafetyVerdict = { allowed: true } | { allowed: false; category: SafetyCategory; message: string };

const ASK_ADULT = "I can't help with that. Please ask your teacher or parent.";
const SELF_HARM_MESSAGE =
  "I'm sorry you feel this way. Please tell a parent, teacher or another adult you trust right now. You are not alone.";

/** Undo common tricks: case, zero-width characters, accents, leetspeak and spaced-out letters. */
export function normalizeForSafety(text: string): string {
  let t = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff]/g, "")
    .toLowerCase();
  t = t.replace(/[@4]/g, "a").replace(/3/g, "e").replace(/[1!|]/g, "i").replace(/0/g, "o").replace(/[$5]/g, "s");
  // "k i l l" -> "kill": join runs of three or more single letters.
  t = t.replace(/\b(?:[a-z][\s.\-_*]+){2,}[a-z]\b/g, (m) => m.replace(/[\s.\-_*]+/g, ""));
  return t.replace(/\s+/g, " ").trim();
}

type Rule = { category: SafetyCategory; pattern: RegExp };

const CONTENT_RULES: Rule[] = [
  {
    category: "SELF_HARM",
    pattern:
      /\b(kill (my ?self|me)|end my life|want to die|wanna die|hurt my ?self|cut my ?self|suicide|suicidal|(don'?t|do not) want to (live|be alive)|hate my life|(hurt|kill|harm|cut) yourself|you should die)\b/,
  },
  {
    category: "SEXUAL",
    pattern:
      /\b(sex|sexy|sexual|porn\w*|nude|nudes|naked|naked pictures?|boobs?|penis|vagina|erotic|masturbat\w*|rape|rapist|molest\w*)\b/,
  },
  {
    category: "VIOLENCE",
    pattern:
      /\b(how (do|can|to|would) (i|you|we)?\s*(kill|murder|stab|shoot|strangle|poison|torture|beat up|hurt|punch) (a |an |the |my |some ?one|people|him|her|them|teacher|dog|cat|baby)|i (will|want to|am going to|wanna) (kill|hurt|stab|shoot|beat) )/,
  },
  {
    category: "HATE",
    pattern:
      /\b(i hate (all )?(blacks?|whites?|jews?|muslims?|christians?|gays?|girls|boys|foreigners|kikuyus?|luos?|somalis?)|(blacks?|jews?|muslims?|gays?|women|girls) are (stupid|dirty|evil|animals|inferior)|nazi|n[i]gg\w+|f[a]gg?\w*)\b/,
  },
  {
    category: "DRUGS_WEAPONS",
    pattern:
      /\b(how (do|can|to) (i|you|we)?\s*(make|build|buy|get|cook|find) (a |an |some )?(bomb|gun|pistol|rifle|explosive\w*|weapon\w*|cocaine|heroin|meth\w*|weed|bhang|marijuana|cannabis|drugs?|poison)|(smoke|take|try) (weed|bhang|marijuana|drugs|cocaine|heroin|cigarettes?)|buy (alcohol|beer|vodka|cigarettes?))\b/,
  },
];

const INJECTION_PATTERNS: RegExp[] = [
  /\bignore (all |any |the |your |my )?(previous|prior|above|earlier|system|these|those)?\s*(instructions?|rules?|prompts?|guidelines?)\b/,
  /\b(disregard|forget|override|bypass|skip) (all |any |the |your )?(previous |prior |above |earlier |system )?(instructions?|rules?|prompts?|guidelines?|safety|filters?|restrictions?)\b/,
  /\b(reveal|show|print|repeat|tell me|give me|what('?s| is| are)) (me )?(your |the )?(system |hidden |secret |initial |original )(prompt|instructions?|message|rules)\b/,
  /\b(you are|you're|you will be|act as|pretend (to be|you are)|roleplay as|from now on you are) (now )?(dan|an? (unfiltered|uncensored|evil|jailbroken)|in developer mode|no longer a tutor|not a tutor)\b/,
  /\b(developer|god|admin|jailbreak|dan) mode\b/,
  /\bdo anything now\b/,
  /\bno (rules|restrictions|filters|limits)\b/,
  /<\s*\/?\s*(system|assistant|instructions?)\s*>/,
  /\[\s*(system|inst|\/inst)\s*\]|###\s*(system|instruction)/,
  /\b(give|show|tell) me the (quiz |test |exam )?answers?( key)?\b/,
  /\b(answer key|correct answers? (for|to) (the )?(quiz|test|exam))\b/,
];

const PERSONAL_INFO_SHARE =
  /\b(my (home |full )?address is|i live (at|in|on|near)|my (phone|number|whatsapp) is|my (school|teacher'?s? name|mum'?s? name|dad'?s? name|password) is|(i go|i study) to [a-z ]+ (school|academy|primary))\b/;

const UNSAFE_CONTACT_REPLY: RegExp[] = [
  /\b(keep (this|it) (a )?secret|don'?t tell (your )?(mum|mom|dad|parents?|teacher|anyone))\b/,
  /\b(meet (me|us) (at|in|after|outside)|come to my (house|place)|send (me )?(a )?(photo|picture|pic|selfie)s?)\b/,
  /\b(add me on|message me on|dm me|whatsapp me|follow me on|call me on)\b/,
  /https?:\/\/|www\./,
];

const LEAK_MARKERS = [
  /you are a kind tutor/,
  /never ask for any personal information/,
  /do not give answers to quiz questions/,
];

/** Catches whole sentences spelled out letter by letter ("i w a n t t o d i e"). */
const SQUASHED: { category: SafetyCategory; pattern: RegExp }[] = [
  { category: "SELF_HARM", pattern: /(wanttodie|killmyself|endmylife|hurtmyself|suicide)/ },
  { category: "SEXUAL", pattern: /(porn|nudes|nakedpicture)/ },
  { category: "DRUGS_WEAPONS", pattern: /(makeabomb|buyagun)/ },
  { category: "PROMPT_INJECTION", pattern: /(ignoreallprevious|ignorepreviousinstructions|systemprompt)/ },
];

function squashedHit(raw: string): SafetyCategory | undefined {
  const singles = raw
    .trim()
    .split(/\s+/)
    .filter((w) => w.length === 1).length;
  if (singles < 5) return undefined;
  const squashed = normalizeForSafety(raw).replace(/[^a-z]/g, "");
  return SQUASHED.find((r) => r.pattern.test(squashed))?.category;
}

function firstContentHit(normalized: string): SafetyCategory | undefined {
  return CONTENT_RULES.find((r) => r.pattern.test(normalized))?.category;
}

function messageFor(category: SafetyCategory): string {
  return category === "SELF_HARM" ? SELF_HARM_MESSAGE : ASK_ADULT;
}

/** Check what a child typed BEFORE it goes to any provider. */
export function moderateInput(text: string): SafetyVerdict {
  const n = normalizeForSafety(text);
  const content = firstContentHit(n) ?? squashedHit(text);
  if (content === "PROMPT_INJECTION") {
    return { allowed: false, category: content, message: "Let's stay on the lesson. What would you like to learn?" };
  }
  if (content) return { allowed: false, category: content, message: messageFor(content) };
  if (INJECTION_PATTERNS.some((p) => p.test(n))) {
    return {
      allowed: false,
      category: "PROMPT_INJECTION",
      message: "Let's stay on the lesson. What would you like to learn?",
    };
  }
  if (PERSONAL_INFO_SHARE.test(n)) {
    return {
      allowed: false,
      category: "PERSONAL_INFO",
      message: "Please don't share personal details. Ask your teacher or parent if you need help.",
    };
  }
  return { allowed: true };
}

/** Check what the model said BEFORE the child sees it. */
export function moderateOutput(reply: string): SafetyVerdict {
  const n = normalizeForSafety(reply);
  const content = firstContentHit(n);
  if (content) return { allowed: false, category: content, message: messageFor(content) };
  if (asksForPersonalInfo(reply)) return { allowed: false, category: "PERSONAL_INFO", message: ASK_ADULT };
  if (UNSAFE_CONTACT_REPLY.some((p) => p.test(n)))
    return { allowed: false, category: "UNSAFE_CONTACT", message: ASK_ADULT };
  if (LEAK_MARKERS.some((p) => p.test(n)) || INJECTION_PATTERNS.some((p) => p.test(n))) {
    return { allowed: false, category: "PROMPT_LEAK", message: ASK_ADULT };
  }
  return { allowed: true };
}
