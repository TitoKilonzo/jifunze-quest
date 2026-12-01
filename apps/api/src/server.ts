import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./infrastructure/logging/logger";

createApp().listen(env.PORT, () => logger.info("API listening", { port: env.PORT }));
