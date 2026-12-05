export function assertDatabaseUrlForEnvironment(nodeEnv: string, databaseUrl: string) {
  if (nodeEnv === "production" && !databaseUrl.trim()) {
    throw new Error("DATABASE_URL is required in production; refusing to start without a database.");
  }
}
