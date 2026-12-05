import { z } from "zod";
import { parseWebOrigins } from "./web-origins";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().default(3000),
    DATABASE_URL: z.string().default(""),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
    WEB_ORIGIN: z.string().default("http://localhost:3000,http://localhost:5173"),
    TRUST_PROXY: z.coerce.number().default(0),
    LOGIN_RATE_LIMIT: z.coerce.number().default(10),
    SESSION_HOURS: z.coerce.number().default(8),
    AI_ROUTE_TUTOR: z.string().default("mock"),
    AI_TUTOR_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    AI_ROUTE_GENERATION: z.string().default("mock"),
    AI_PROVIDER_A_NAME: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-z0-9._-]+$/i)
      .default("a"),
    AI_PROVIDER_B_NAME: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-z0-9._-]+$/i)
      .default("b"),
    AI_PROVIDER_C_NAME: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-z0-9._-]+$/i)
      .default("c"),
    AI_DAILY_LIMIT_PER_USER: z.coerce.number().default(20),
    AI_DAILY_LIMIT_PLATFORM: z.coerce.number().default(500),
    /** JQ-611: US$ per 1M tokens, keyed "provider/model". See modules/ai/pricing.ts. */
    AI_PRICING_JSON: z.string().default("{}"),
    SMTP_HOST: z.string().default(""),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    SMTP_USER: z.string().default(""),
    SMTP_PASS: z.string().default(""),
    SMTP_FROM: z.union([z.string().email(), z.literal("no-reply@localhost")]).default("no-reply@localhost"),
    ADMIN_CONTACT_EMAIL: z.union([z.string().email(), z.literal("")]).default(""),
    S3_BUCKET: z.string().default(""),
    S3_REGION: z.string().default("us-east-1"),
    S3_ENDPOINT: z.union([z.string().url(), z.literal("")]).default(""),
    S3_ACCESS_KEY_ID: z.string().default(""),
    S3_SECRET_ACCESS_KEY: z.string().default(""),
    S3_FORCE_PATH_STYLE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
  })
  .superRefine((config, context) => {
    if (Boolean(config.SMTP_USER) !== Boolean(config.SMTP_PASS)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "SMTP_USER and SMTP_PASS must be configured together",
        path: ["SMTP_USER"],
      });
    }
    if (Boolean(config.S3_ACCESS_KEY_ID) !== Boolean(config.S3_SECRET_ACCESS_KEY)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY must be configured together",
        path: ["S3_ACCESS_KEY_ID"],
      });
    }
  });

const cleanedEnv = Object.fromEntries(
  Object.entries(process.env).map(([key, value]) => [key, value === "" ? undefined : value]),
);

export const env = schema.parse(cleanedEnv);
export const webOrigins = parseWebOrigins(env.WEB_ORIGIN);
