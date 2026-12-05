import { Pool } from "pg";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { env } from "../../config/env";
import { logger } from "../logging/logger";
import { assertDatabaseUrlForEnvironment } from "./database-config";
import { hash } from "@node-rs/argon2";

export type Tx = Prisma.TransactionClient;

let databaseConnectionError: string | undefined;

async function createMockPrisma(): Promise<PrismaClient> {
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

  const stores = new Map<string, Array<Record<string, any>>>();
  const store = (modelName: string) => {
    let rows = stores.get(modelName);
    if (!rows) {
      rows = [];
      stores.set(modelName, rows);
    }
    return rows;
  };

  const matches = (row: Record<string, any>, where: Record<string, any> | undefined): boolean => {
    if (!where) return true;
    return Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (key === "role" && row.roleId) {
        const role = store("role").find((candidate) => candidate.id === row.roleId);
        return Boolean(role) && matches(role ?? {}, value as Record<string, any>);
      }
      if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
        if ("equals" in value) return row[key] === value.equals;
        if ("in" in value) return Array.isArray(value.in) && value.in.includes(row[key]);
        if ("not" in value) return row[key] !== value.not;
        return matches(row[key] ?? {}, value);
      }
      return row[key] === value;
    });
  };

  let mockId = 0;
  const nextId = (modelName: string) => `${modelName}-${++mockId}`;

  const hydrateUser = (row: Record<string, any>) => {
    const userRoles = store("userRole").filter((link) => link.userId === row.id);
    return {
      ...row,
      roles: userRoles.map((link) => ({
        role: store("role").find((role) => role.id === link.roleId) ?? null,
      })),
    };
  };

  const createModelMock = (modelName: string) => {
    const rows = store(modelName);
    const findMany = async (args?: { where?: Record<string, any> }) =>
      modelName === "grade" && rows.length === 0
        ? demoGrades
        : rows.filter((row) => matches(row, args?.where));
    const findFirst = async (args?: { where?: Record<string, any> }) => {
      const row = (await findMany(args))[0] ?? null;
      return modelName === "user" && row ? hydrateUser(row) : row;
    };
    const findUnique = async (args?: { where?: Record<string, any> }) => {
      const row = rows.find((candidate) => matches(candidate, args?.where)) ?? null;
      return modelName === "user" && row ? hydrateUser(row) : row;
    };

    return {
      findMany,
      findFirst,
      findUnique,
      findFirstOrThrow: async (args?: { where?: Record<string, any> }) => {
        const row = await findFirst(args);
        if (!row) throw new Error(`${modelName} record not found`);
        return row;
      },
      findUniqueOrThrow: async (args?: { where?: Record<string, any> }) => {
        const row = await findUnique(args);
        if (!row) throw new Error(`${modelName} record not found`);
        return row;
      },
      count: async (args?: { where?: Record<string, any> }) =>
        modelName === "grade" && rows.length === 0 ? demoGrades.length : rows.filter((row) => matches(row, args?.where)).length,
      create: async (args?: { data?: Record<string, any> }) => {
        const data = args?.data ?? {};
        const row: Record<string, any> = {
          id: nextId(modelName),
          createdAt: new Date(),
          status: modelName === "user" ? "ACTIVE" : undefined,
          ...data,
        };
        delete row.roles;

        if (modelName === "role") row.name = data.name;
        if (modelName === "user" && data.roles?.create) {
          const roleCreate = data.roles.create as Record<string, any>;
          let roleId = roleCreate.roleId as string | undefined;
          const roleName = roleCreate.role?.connect?.name as string | undefined;
          if (!roleId && roleName) roleId = store("role").find((role) => role.name === roleName)?.id;
          if (roleId) store("userRole").push({ id: nextId("userRole"), userId: row.id, roleId });
        }

        rows.push(row);
        return modelName === "user" ? hydrateUser(row) : row;
      },
      createMany: async (args?: { data?: Record<string, any> | Record<string, any>[]; skipDuplicates?: boolean }) => {
        const records = Array.isArray(args?.data) ? args.data : args?.data ? [args.data] : [];
        let count = 0;
        for (const data of records) {
          const uniqueKey = modelName === "level" ? "xpThreshold" : modelName === "badge" ? "code" : "name";
          if (args?.skipDuplicates && rows.some((row) => row[uniqueKey] === data[uniqueKey])) continue;
          rows.push({ id: nextId(modelName), createdAt: new Date(), ...data });
          count++;
        }
        return { count };
      },
      update: async (args?: { where?: Record<string, any>; data?: Record<string, any> }) => {
        const index = rows.findIndex((row) => matches(row, args?.where));
        if (index >= 0) Object.assign(rows[index], args?.data ?? {});
        return index >= 0 ? rows[index] : args?.data ?? {};
      },
      updateMany: async (args?: { where?: Record<string, any>; data?: Record<string, any> }) => {
        const affected = rows.filter((row) => matches(row, args?.where));
        affected.forEach((row) => Object.assign(row, args?.data ?? {}));
        return { count: affected.length };
      },
      upsert: async (args?: {
        where?: Record<string, any>;
        create?: Record<string, any>;
        update?: Record<string, any>;
      }) => {
        const index = rows.findIndex((row) => matches(row, args?.where));
        if (index >= 0) {
          Object.assign(rows[index], args?.update ?? {});
          return rows[index];
        }
        const row = { id: nextId(modelName), createdAt: new Date(), ...(args?.create ?? {}) };
        rows.push(row);
        return row;
      },
      delete: async (args?: { where?: Record<string, any> }) => {
        const index = rows.findIndex((row) => matches(row, args?.where));
        if (index < 0) throw new Error(`${modelName} record not found`);
        return rows.splice(index, 1)[0];
      },
      deleteMany: async (args?: { where?: Record<string, any> }) => {
        let count = 0;
        for (let index = rows.length - 1; index >= 0; index--) {
          if (matches(rows[index], args?.where)) {
            rows.splice(index, 1);
            count++;
          }
        }
        return { count };
      },
      aggregate: async () => ({ _sum: {}, _count: 0 }),
      groupBy: async () => [],
    };
  };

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

  const roleRows = store("role");
  for (const name of ["LEARNER", "TEACHER", "PARENT", "ADMIN"]) {
    roleRows.push({ id: `role-${name}`, name });
  }
  const passwordHash = await hash("Jifunze@123");
  for (const [email, displayName, roleName] of [
    ["admin@jifunze.ac.ke", "Demo Admin", "ADMIN"],
    ["teacher@jifunze.ac.ke", "Demo Teacher", "TEACHER"],
    ["learner@jifunze.ac.ke", "Demo Learner", "LEARNER"],
    ["parent@jifunze.ac.ke", "Demo Parent", "PARENT"],
  ] as const) {
    const id = `user-${roleName.toLowerCase()}`;
    store("user").push({
      id,
      email,
      displayName,
      passwordHash,
      status: "ACTIVE",
      mustChangePassword: false,
      createdAt: new Date(),
    });
    store("userRole").push({
      id: `userRole-${roleName.toLowerCase()}`,
      userId: id,
      roleId: `role-${roleName}`,
    });
  }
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
assertDatabaseUrlForEnvironment(env.NODE_ENV, env.DATABASE_URL);
if (!env.DATABASE_URL) {
  isDatabaseMock = true;
  prisma = await createMockPrisma();
} else {
  if (env.NODE_ENV === "production" && !(await isDatabaseReachable(env.DATABASE_URL))) {
    throw new Error("Production database is unreachable; refusing to start.");
  }
  if (env.NODE_ENV === "development" && !(await isDatabaseReachable(env.DATABASE_URL))) {
    isDatabaseMock = true;
    prisma = await createMockPrisma();
  } else {
    try {
      prisma = new PrismaClient({
        adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
      });
      isDatabaseMock = false;
    } catch (error) {
      databaseConnectionError = error instanceof Error ? error.message : String(error);
      if (env.NODE_ENV === "production") throw error;
      isDatabaseMock = true;
      prisma = await createMockPrisma();
    }
  }
}

export { databaseConnectionError, isDatabaseMock, prisma };
