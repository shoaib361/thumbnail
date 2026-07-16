import pino from "pino";
import { pinoHttp } from "pino-http";
import { env } from "../config/env.js";

export const logger = pino({ level: env.debug ? "debug" : "info" });

export const httpLogger = pinoHttp({
  logger,
  autoLogging: true,
  redact: ["req.headers.authorization", "req.headers.cookie"],
});
