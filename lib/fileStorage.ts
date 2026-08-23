import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { supabase, supabaseStorageBucket } from "./supabase.ts";

export const TEMP_UPLOAD_ROOT = path.join(
  import.meta.dirname,
  "..",
  "tmp",
  "uploads",
);

export const SUPABASE_STORAGE_PROVIDER = "supabase";
const SIGNED_DOWNLOAD_SECONDS = 60;

export interface PersistedUpload {
  storageKey: string;
  storageProvider: typeof SUPABASE_STORAGE_PROVIDER;
}

export interface FileDownloadTarget {
  type: "redirect";
  url: string;
}

export const createStorageKey = (ownerId: number): string =>
  `users/${ownerId}/${randomUUID()}`;

export const persistUploadedFile = async (
  temporaryPath: string,
  storageKey: string,
  mimeType: string,
): Promise<PersistedUpload> => {
  const fileStream = createReadStream(temporaryPath);
  const { error } = await supabase.storage
    .from(supabaseStorageBucket)
    .upload(storageKey, fileStream, {
      cacheControl: "3600",
      contentType: mimeType || "application/octet-stream",
      upsert: false,
    });

  if (error) throw error;

  return {
    storageKey,
    storageProvider: SUPABASE_STORAGE_PROVIDER,
  };
};

export const deleteStoredFile = async (
  storageProvider: string,
  storageKey: string,
): Promise<void> => {
  if (storageProvider !== SUPABASE_STORAGE_PROVIDER) {
    throw new Error(`Unsupported storage provider: ${storageProvider}`);
  }

  const { error } = await supabase.storage
    .from(supabaseStorageBucket)
    .remove([storageKey]);

  if (error) throw error;
};

export const deleteTemporaryFile = async (
  temporaryPath: string,
): Promise<void> => {
  try {
    await unlink(temporaryPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
};

export const getFileDownloadTarget = async (
  storageProvider: string,
  storageKey: string,
  downloadName: string,
): Promise<FileDownloadTarget> => {
  if (storageProvider !== SUPABASE_STORAGE_PROVIDER) {
    throw new Error(`Unsupported storage provider: ${storageProvider}`);
  }

  const { data, error } = await supabase.storage
    .from(supabaseStorageBucket)
    .createSignedUrl(storageKey, SIGNED_DOWNLOAD_SECONDS, {
      download: downloadName,
    });

  if (error) throw error;
  return { type: "redirect", url: data.signedUrl };
};
