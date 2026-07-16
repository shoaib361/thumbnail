import { Queue, QueueEvents } from "bullmq";
import { Redis as IORedis } from "ioredis";
import type { PipelineInput } from "@thumbnail-ai/shared";
import { env } from "../config/env.js";

export const GENERATION_QUEUE_NAME = "thumbnail-generation";

export interface GenerationJobData {
  input: PipelineInput;
  projectId?: string;
  userId?: string;
  regenerationScope?: string;
  parentRunId?: string;
}

let _connection: IORedis | undefined;
export function redisConnection(): IORedis {
  if (!_connection) _connection = new IORedis(env.redisUrl, { maxRetriesPerRequest: null });
  return _connection;
}

let _queue: Queue<GenerationJobData> | undefined;
export function generationQueue(): Queue<GenerationJobData> {
  if (!_queue) _queue = new Queue<GenerationJobData>(GENERATION_QUEUE_NAME, { connection: redisConnection() });
  return _queue;
}

let _queueEvents: QueueEvents | undefined;
export function generationQueueEvents(): QueueEvents {
  if (!_queueEvents) _queueEvents = new QueueEvents(GENERATION_QUEUE_NAME, { connection: redisConnection() });
  return _queueEvents;
}
