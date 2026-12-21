import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export interface DocumentStorageAdapter {
  put(objectKey: string, bytes: Uint8Array, mimeType: string): Promise<void>;
  get(objectKey: string): Promise<Uint8Array | null>;
  delete(objectKey: string): Promise<void>;
}

class LocalDocumentStorage implements DocumentStorageAdapter {
  private readonly root = process.env.DOCUMENT_STORAGE_ROOT
    ? path.resolve(process.env.DOCUMENT_STORAGE_ROOT)
    : path.join(process.cwd(), ".niropath-data", "documents");

  async put(objectKey: string, bytes: Uint8Array) {
    await mkdir(this.root, { recursive: true });
    const safeKey = path.basename(objectKey);
    await writeFile(path.join(this.root, safeKey), bytes, { mode: 0o600 });
  }

  async get(objectKey: string) {
    try {
      return await readFile(path.join(this.root, path.basename(objectKey)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async delete(objectKey: string) {
    try {
      await unlink(path.join(this.root, path.basename(objectKey)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
}

export function createDocumentObjectKey(ownerUserId: string, extension: string) {
  return `${ownerUserId}/${randomUUID()}${extension}`;
}

export const documentStorage: DocumentStorageAdapter = new LocalDocumentStorage();
