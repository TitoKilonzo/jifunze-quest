import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/infrastructure/database/prisma";

describe("speed safeguards", () => {
  it("caches only the public curriculum, never signed-in or auth replies", async () => {
    const app = createApp();
    const outline = await request(app).get("/api/v1/public/curriculum");
    expect(outline.headers["cache-control"]).toBe("public, max-age=60");
    for (const path of ["/api/v1/auth/me", "/api/v1/learner/progress"]) {
      expect((await request(app).get(path)).headers["cache-control"]).toBe("no-store");
    }
  });

  it("compresses large responses", async () => {
    const response = await request(createApp()).get("/api/v1/public/curriculum").set("accept-encoding", "gzip");
    expect(response.headers.vary).toMatch(/accept-encoding/i);
  });

  it("indexes every foreign key", async () => {
    const missing = await prisma.$queryRawUnsafe<{ t: string; cols: string }[]>(`
SELECT c.conrelid::regclass::text AS t, string_agg(a.attname, ',' ORDER BY k.ord) AS cols
FROM pg_constraint c
JOIN LATERAL unnest(c.conkey) WITH ORDINALITY k(att,ord) ON true
JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.att
WHERE c.contype='f' AND NOT EXISTS (
  SELECT 1 FROM pg_index i WHERE i.indrelid=c.conrelid AND i.indpred IS NULL
   AND (string_to_array(i.indkey::text,' ')::int2[])[1:array_length(c.conkey,1)] = c.conkey)
GROUP BY c.oid, c.conrelid ORDER BY 1,2
    `);
    expect(missing).toEqual([]);
  });
});
