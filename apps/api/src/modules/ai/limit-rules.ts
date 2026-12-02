/** Pure limit rule, kept free of database imports so it can be unit tested without a database. */
export type AiLimits = { perUser: number; platform: number };
export type AiCounts = { mine: number; all: number };

export const isOverLimit = (counts: AiCounts, limits: AiLimits) =>
  counts.mine >= limits.perUser || counts.all >= limits.platform;
