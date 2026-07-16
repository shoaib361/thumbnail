import type { NextFunction, Request, Response } from "express";
import { InsufficientCreditsError } from "../db/repositories/creditRepository.js";
import { logger } from "./logger.js";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof InsufficientCreditsError) {
    return res.status(402).json({ error: err.message, balance: err.balance, required: err.required });
  }
  logger.error({ err, path: req.path }, "Unhandled error");
  const message = err instanceof Error ? err.message : "Internal server error";
  res.status(500).json({ error: message });
}
