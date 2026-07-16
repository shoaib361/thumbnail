export interface Storage {
  /** Uploads a buffer under `key` and returns a URL the frontend can load it from. */
  put(key: string, data: Buffer, contentType: string): Promise<string>;
  /** Resolves a previously-put key to a loadable URL without re-uploading. */
  getUrl(key: string): string;
}
