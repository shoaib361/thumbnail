import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env, hasDB, hasQueue, hasCVService } from "./config/env.js";
import { httpLogger } from "./middleware/logger.js";
import { apiRateLimiter, authRateLimiter } from "./middleware/rateLimit.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { passport } from "./modules/auth/passportStrategies.js";
import generateRouter from "./routes/generate.js";
import regenerateRouter from "./routes/regenerate.js";
import authRouter from "./routes/auth.js";
import brandKitRouter from "./routes/brandKit.js";
import projectsRouter from "./routes/projects.js";
import creditsRouter from "./routes/credits.js";
import chatRouter from "./routes/chat.js";
import adminRouter from "./routes/admin.js";

/** Builds the Express app without binding a port, so tests can exercise it via supertest. */
export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(cors({ origin: env.corsOrigin, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(httpLogger);
  app.use(passport.initialize());
  app.use(apiRateLimiter);

  app.get("/health", (_req, res) =>
    res.json({
      ok: true,
      db: hasDB(),
      queue: hasQueue(),
      cvService: hasCVService(),
    }),
  );

  app.use("/api/auth", authRateLimiter, authRouter);
  app.use("/api/brand-kit", brandKitRouter);
  app.use("/api/projects", projectsRouter);
  app.use("/api/credits", creditsRouter);
  app.use("/api/chat", chatRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api", generateRouter);
  app.use("/api", regenerateRouter);

  app.use(errorHandler);

  return app;
}
