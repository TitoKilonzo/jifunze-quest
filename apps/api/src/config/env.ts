import { z } from "zod";
import { parseWebOrigins } from "./web-origins";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (copy .env.example to .env)"),
  WEB_ORIGIN: z.string().default("http://localhost:5173"),
  TRUST_PROXY: z.coerce.number().default(0),
  LOGIN_RATE_LIMIT: z.coerce.number().default(10),
  SESSION_HOURS: z.coerce.number().default(8),
  AI_ROUTE_TUTOR: z.string().default("mock"),
  AI_ROUTE_GENERATION: z.string().default("mock"),
  AI_DAILY_LIMIT_PER_USER: z.coerce.number().default(20),
  AI_DAILY_LIMIT_PLATFORM: z.coerce.number().default(500),
});

export const env = schema.parse(process.env);
export const webOrigins = parseWebOrigins(env.WEB_ORIGIN);
