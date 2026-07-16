import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { env } from "../config/env.js";
import type { Storage } from "./types.js";

export class S3Storage implements Storage {
  private client: S3Client;

  constructor() {
    this.client = new S3Client({
      region: env.s3Region,
      endpoint: env.s3Endpoint || undefined,
      forcePathStyle: env.s3ForcePathStyle,
      credentials: { accessKeyId: env.s3AccessKeyId, secretAccessKey: env.s3SecretAccessKey },
    });
  }

  async put(key: string, data: Buffer, contentType: string): Promise<string> {
    await this.client.send(
      new PutObjectCommand({ Bucket: env.s3Bucket, Key: key, Body: data, ContentType: contentType }),
    );
    return this.getUrl(key);
  }

  getUrl(key: string): string {
    if (env.s3PublicBaseUrl) return `${env.s3PublicBaseUrl.replace(/\/$/, "")}/${key}`;
    // No public base URL configured (private bucket) — caller should await getSignedUrlAsync instead
    // for a time-limited link; this synchronous fallback still returns a stable reference URL.
    return `${env.s3Endpoint.replace(/\/$/, "")}/${env.s3Bucket}/${key}`;
  }

  async getSignedUrlAsync(key: string, expiresInSec = 3600): Promise<string> {
    const command = new GetObjectCommand({ Bucket: env.s3Bucket, Key: key });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSec });
  }
}
