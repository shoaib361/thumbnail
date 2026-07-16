import { createApp } from "./app.js";
import { env, hasDB, hasQueue } from "./config/env.js";
import { logger } from "./middleware/logger.js";

const app = createApp();

app.listen(env.port, () => {
  logger.info(
    { port: env.port, imageProvider: env.imageProvider, llm: Boolean(env.anthropicApiKey), db: hasDB(), queue: hasQueue() },
    "AI Thumbnail Designer API listening",
  );
});
