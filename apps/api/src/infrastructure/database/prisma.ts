import { Pool } from "pg";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "../../config/env";
import { logger } from "../logging/logger";

export type Tx = Prisma.TransactionClient;

let databaseConnectionError: string | undefined;

function createMockPrisma(): PrismaClient {
  logger.warn("Database not connected — using in-memory mock");
  const demoGrades = [
    {
      level: 1,
      curriculumVersion: {
        name: "Jifunze Quest Demo Curriculum",
        version: "0.1.0",
        sourceNote:
          "DEMO CONTENT written to test the software. NOT verified against official KICD curriculum designs. DEMO- codes are not official codes.",
      },
      learningAreas: [
        {
          id: "demo-env-1",
          name: "Environmental Activities",
          strands: [
            {
              id: "demo-s1",
              title: "Social Environment",
              subStrands: [{ id: "demo-ss1", title: "Cleaning My Body", outcomes: [] }],
            },
          ],
        },
      ],
    },
  ];

  const createModelMock = (modelName: string) => ({
    findMany: async () => (modelName === "grade" ? demoGrades : []),
    findFirst: async () => null,
    findUnique: async () => null,
    count: async () => 0,
    create: async (args?: { data?: Record<string, unknown> }) => ({
      id: "mock-id",
      createdAt: new Date(),
      ...args?.data,
    }),
    createMany: async () => ({ count: 0 }),
    update: async (args?: { data?: Record<string, unknown> }) => args?.data ?? {},
    updateMany: async () => ({ count: 0 }),
    upsert: async (args?: { create?: Record<string, unknown>; update?: Record<string, unknown> }) =>
      args?.create ?? args?.update ?? {},
    delete: async () => ({}),
    deleteMany: async () => ({ count: 0 }),
    aggregate: async () => ({ _sum: {}, _count: 0 }),
    groupBy: async () => [],
  });

  const modelCache = new Map<string, ReturnType<typeof createModelMock>>();
  const proxy: unknown = new Proxy(
    {},
    {
      get: (_target, prop: string | symbol) => {
        if (typeof prop !== "string") return undefined;
        if (prop === "$queryRaw") return async () => [{ "?column?": 1 }];
        if (prop === "$executeRaw") return async () => 0;
        if (prop === "$connect" || prop === "$disconnect") return async () => undefined;
        if (prop === "$transaction") {
          return async (arg: unknown) => {
            if (Array.isArray(arg)) return Promise.all(arg);
            if (typeof arg === "function") return (arg as (tx: unknown) => Promise<unknown>)(proxy);
            return null;
          };
        }
        let model = modelCache.get(prop);
        if (!model) {
          model = createModelMock(prop);
          modelCache.set(prop, model);
        }
        return model;
      },
    },
  );
  return proxy as PrismaClient;
}

async function isDatabaseReachable(connectionString: string): Promise<boolean> {
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 5000 });
  try {
    await pool.query("SELECT 1");
    return true;
  } catch (error) {
    databaseConnectionError = error instanceof Error ? error.message : String(error);
    return false;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

let prisma: PrismaClient;
let isDatabaseMock: boolean;
if (!env.DATABASE_URL) {
  isDatabaseMock = true;
  prisma = createMockPrisma();
} else if (env.NODE_ENV === "development" && !(await isDatabaseReachable(env.DATABASE_URL))) {
  isDatabaseMock = true;
  prisma = createMockPrisma();
} else {
  try {
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
    });
    isDatabaseMock = false;
  } catch (error) {
    databaseConnectionError = error instanceof Error ? error.message : String(error);
    isDatabaseMock = true;
    prisma = createMockPrisma();
  }
}

export { databaseConnectionError, isDatabaseMock, prisma };
