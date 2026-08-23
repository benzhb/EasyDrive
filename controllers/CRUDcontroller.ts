import type { NextFunction, Request, Response } from "express";
import { Prisma } from "../generated/prisma/client.ts";
import { prisma } from "../lib/prisma.ts";
import {
  directoryRedirect,
  parsePositiveInteger,
} from "../lib/drivePaths.ts";
import {
  createStorageKey,
  deleteTemporaryFile,
  getFileDownloadTarget,
  persistUploadedFile,
  SUPABASE_STORAGE_PROVIDER,
} from "../lib/fileStorage.ts";
import {
  canCreateChildFolder,
  folderDepthIsAllowed,
  getOwnedDescendantFolderIds,
  getOwnedFolderTrail,
} from "../lib/folders.ts";
import {
  MAX_FOLDERS_PER_USER,
  MAX_STORED_FILES_PER_USER,
} from "../lib/limits.ts";
import { processStorageDeletionJobs } from "../lib/storageCleanup.ts";

class StorageQuotaExceededError extends Error {}
class FileLimitExceededError extends Error {}
class FolderLimitExceededError extends Error {}
class FolderDepthExceededError extends Error {}
class OwnedFolderNotFoundError extends Error {}
class OwnedFileNotFoundError extends Error {}

const UPLOAD_CLEANUP_GUARD_MS = 15 * 60 * 1000;
const USER_MUTATION_TIMEOUT_MS = 2 * 60 * 1000;
const MAX_POSTGRES_INTEGER = 2_147_483_647;

type TransactionClient = Prisma.TransactionClient;

interface StorageObjectReference {
  ownerId: number;
  sizeBytes: number;
  storageKey: string;
  storageProvider: string;
}

const normalizeName = (value: unknown, maxLength: number): string | null => {
  if (typeof value !== "string") return null;

  const name = value.trim();
  if (!name || name.length > maxLength || /[\u0000-\u001f\u007f]/.test(name)) {
    return null;
  }

  return name;
};

const uploadedFileName = (originalName: string): string => {
  const basename = originalName.split(/[\\/]/).at(-1);
  return normalizeName(basename, 255) ?? "Untitled file";
};

const optionalFolderId = (
  value: unknown,
): { valid: true; id: number | null } | { valid: false } => {
  if (value === undefined || value === null || value === "") {
    return { valid: true, id: null };
  }

  const id = parsePositiveInteger(value);
  return id === null ? { valid: false } : { valid: true, id };
};

const requestFiles = (req: Request): Express.Multer.File[] =>
  Array.isArray(req.files) ? req.files : [];

const cleanUpTemporaryFiles = async (
  files: Express.Multer.File[],
): Promise<void> => {
  const results = await Promise.allSettled(
    files.map((file) => deleteTemporaryFile(file.path)),
  );

  for (const result of results) {
    if (result.status === "rejected") {
      console.error("Unable to remove temporary upload", result.reason);
    }
  }
};

const lockUser = async (
  transaction: TransactionClient,
  userId: number,
): Promise<void> => {
  const users = await transaction.$queryRaw<Array<{ id: number }>>(Prisma.sql`
    SELECT "id"
    FROM "User"
    WHERE "id" = ${userId}
    FOR UPDATE
  `);

  if (users.length !== 1) throw new Error("Authenticated user no longer exists");
};

const runUserMutation = async <T>(
  userId: number,
  work: (transaction: TransactionClient) => Promise<T>,
): Promise<T> =>
  prisma.$transaction(
    async (transaction) => {
      await lockUser(transaction, userId);
      return work(transaction);
    },
    { maxWait: 10_000, timeout: USER_MUTATION_TIMEOUT_MS },
  );

const exactBilledStorageUsage = async (
  transaction: TransactionClient,
  userId: number,
): Promise<number> => {
  const [storedFiles, pendingDeletions] = await Promise.all([
    transaction.storedFile.aggregate({
      where: { ownerId: userId },
      _sum: { sizeBytes: true },
    }),
    transaction.storageDeletion.aggregate({
      where: { ownerId: userId },
      _sum: { sizeBytes: true },
    }),
  ]);

  return (
    (storedFiles._sum.sizeBytes ?? 0) +
    (pendingDeletions._sum.sizeBytes ?? 0)
  );
};

const reconcileStorageUsage = async (
  transaction: TransactionClient,
  userId: number,
): Promise<number> => {
  const storageUsedBytes = await exactBilledStorageUsage(transaction, userId);
  await transaction.user.update({
    where: { id: userId },
    data: { storageUsedBytes: Math.min(storageUsedBytes, MAX_POSTGRES_INTEGER) },
  });
  return storageUsedBytes;
};

const enqueueStorageDeletions = async (
  transaction: TransactionClient,
  files: StorageObjectReference[],
  nextAttemptAt = new Date(),
): Promise<void> => {
  if (files.length === 0) return;

  await transaction.storageDeletion.createMany({
    data: files.map((file) => ({
      ownerId: file.ownerId,
      sizeBytes: file.sizeBytes,
      storageKey: file.storageKey,
      storageProvider: file.storageProvider,
      nextAttemptAt,
    })),
    skipDuplicates: true,
  });
};

const accelerateStorageCleanup = async (
  files: StorageObjectReference[],
): Promise<void> => {
  if (files.length === 0) return;

  try {
    await prisma.storageDeletion.updateMany({
      where: { storageKey: { in: files.map(({ storageKey }) => storageKey) } },
      data: { nextAttemptAt: new Date() },
    });
  } catch (error) {
    console.error("Unable to schedule failed upload cleanup", error);
  }

  void processStorageDeletionJobs(files.map(({ storageKey }) => storageKey));
};

const redirectToDirectoryError = (
  res: Response,
  username: string,
  folderId: number | null,
  error: string,
): void => {
  res.redirect(303, directoryRedirect(username, folderId, { error }));
};

export const createFolder = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const parent = optionalFolderId(req.body.folderId);
  const name = normalizeName(req.body.name, 120);

  if (!parent.valid) {
    res.status(404).render("404");
    return;
  }

  if (!name) {
    redirectToDirectoryError(
      res,
      user.username,
      parent.id,
      "folder-name-invalid",
    );
    return;
  }

  try {
    await runUserMutation(user.id, async (transaction) => {
      const folderCount = await transaction.folder.count({
        where: { ownerId: user.id },
      });
      if (folderCount >= MAX_FOLDERS_PER_USER) {
        throw new FolderLimitExceededError();
      }

      if (parent.id !== null) {
        const trail = await getOwnedFolderTrail(transaction, parent.id, user.id);
        if (!trail) throw new OwnedFolderNotFoundError();
        if (!canCreateChildFolder(trail)) {
          throw new FolderDepthExceededError();
        }
      }

      await transaction.folder.create({
        data: {
          name,
          ownerId: user.id,
          parentId: parent.id,
        },
      });
    });

    res.redirect(
      303,
      directoryRedirect(user.username, parent.id, { notice: "folder-created" }),
    );
  } catch (error) {
    if (error instanceof OwnedFolderNotFoundError) {
      res.status(404).render("404");
      return;
    }
    if (error instanceof FolderLimitExceededError) {
      redirectToDirectoryError(res, user.username, parent.id, "folder-limit");
      return;
    }
    if (error instanceof FolderDepthExceededError) {
      redirectToDirectoryError(res, user.username, parent.id, "folder-depth");
      return;
    }
    next(error);
  }
};

export const requireUploadCapacity = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const folderId = optionalFolderId(req.query.folderId);
  const redirectFolderId = folderId.valid ? folderId.id : null;

  try {
    if (user.storageUsedBytes >= user.storageLimitBytes) {
      redirectToDirectoryError(
        res,
        user.username,
        redirectFolderId,
        "storage-limit",
      );
      return;
    }

    const [storedFileCount, pendingDeletionCount] = await Promise.all([
      prisma.storedFile.count({ where: { ownerId: user.id } }),
      prisma.storageDeletion.count({ where: { ownerId: user.id } }),
    ]);
    const fileCount = storedFileCount + pendingDeletionCount;
    if (fileCount >= MAX_STORED_FILES_PER_USER) {
      redirectToDirectoryError(
        res,
        user.username,
        redirectFolderId,
        "file-limit",
      );
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
};

export const uploadFiles = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const files = requestFiles(req);
  const folderInput = optionalFolderId(req.body.folderId ?? req.query.folderId);

  if (!folderInput.valid) {
    await cleanUpTemporaryFiles(files);
    res.status(404).render("404");
    return;
  }

  const folderId = folderInput.id;
  const totalUploadBytes = files.reduce((total, file) => total + file.size, 0);
  const preparedFiles = files.map((file) => ({
    file,
    ownerId: user.id,
    sizeBytes: file.size,
    storageKey: createStorageKey(user.id),
    storageProvider: SUPABASE_STORAGE_PROVIDER,
  }));
  const storageKeys = preparedFiles.map(({ storageKey }) => storageKey);
  let cleanupGuardsCreated = false;

  try {
    if (files.length === 0) {
      redirectToDirectoryError(res, user.username, folderId, "no-files");
      return;
    }

    if (totalUploadBytes > user.storageLimitBytes) {
      redirectToDirectoryError(res, user.username, folderId, "storage-limit");
      return;
    }

    await prisma.storageDeletion.createMany({
      data: preparedFiles.map(({ sizeBytes, storageKey, storageProvider }) => ({
        ownerId: user.id,
        sizeBytes,
        storageKey,
        storageProvider,
        nextAttemptAt: new Date(Date.now() + UPLOAD_CLEANUP_GUARD_MS),
      })),
    });
    cleanupGuardsCreated = true;

    await runUserMutation(user.id, async (transaction) => {
      const databaseUser = await transaction.user.findUnique({
        where: { id: user.id },
        select: { storageLimitBytes: true },
      });
      if (!databaseUser) throw new Error("Authenticated user no longer exists");

      if (folderId !== null) {
        const trail = await getOwnedFolderTrail(transaction, folderId, user.id);
        if (!trail) throw new OwnedFolderNotFoundError();
        if (!folderDepthIsAllowed(trail)) throw new FolderDepthExceededError();
      }

      const [storedFileCount, pendingDeletionCount, currentUsage] =
        await Promise.all([
          transaction.storedFile.count({ where: { ownerId: user.id } }),
          transaction.storageDeletion.count({
            where: {
              ownerId: user.id,
              storageKey: { notIn: storageKeys },
            },
          }),
          exactBilledStorageUsage(transaction, user.id),
        ]);
      const fileCount = storedFileCount + pendingDeletionCount;

      if (fileCount + files.length > MAX_STORED_FILES_PER_USER) {
        throw new FileLimitExceededError();
      }
      if (currentUsage > databaseUser.storageLimitBytes) {
        throw new StorageQuotaExceededError();
      }

      await transaction.user.update({
        where: { id: user.id },
        data: { storageUsedBytes: currentUsage },
      });

      for (const preparedFile of preparedFiles) {
        await persistUploadedFile(
          preparedFile.file.path,
          preparedFile.storageKey,
          preparedFile.file.mimetype,
        );
      }

      await transaction.storedFile.createMany({
        data: preparedFiles.map(({ file, storageKey, storageProvider }) => ({
          name: uploadedFileName(file.originalname),
          mimeType: file.mimetype || "application/octet-stream",
          sizeBytes: file.size,
          storageKey,
          storageProvider,
          ownerId: user.id,
          folderId,
        })),
      });

      await transaction.storageDeletion.deleteMany({
        where: { storageKey: { in: storageKeys } },
      });
    });

    cleanupGuardsCreated = false;
    res.redirect(
      303,
      directoryRedirect(user.username, folderId, { notice: "files-uploaded" }),
    );
  } catch (error) {
    if (cleanupGuardsCreated) await accelerateStorageCleanup(preparedFiles);

    if (error instanceof OwnedFolderNotFoundError) {
      res.status(404).render("404");
      return;
    }
    if (error instanceof StorageQuotaExceededError) {
      redirectToDirectoryError(res, user.username, folderId, "storage-limit");
      return;
    }
    if (error instanceof FileLimitExceededError) {
      redirectToDirectoryError(res, user.username, folderId, "file-limit");
      return;
    }
    if (error instanceof FolderDepthExceededError) {
      redirectToDirectoryError(res, user.username, folderId, "folder-depth");
      return;
    }

    next(error);
  } finally {
    await cleanUpTemporaryFiles(files);
  }
};

export const renameFolder = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const folderId = parsePositiveInteger(req.params.folderId);

  if (folderId === null) {
    res.status(404).render("404");
    return;
  }

  const name = normalizeName(req.body.name, 120);

  try {
    const parentId = await runUserMutation(user.id, async (transaction) => {
      const folder = await transaction.folder.findFirst({
        where: { id: folderId, ownerId: user.id },
        select: { id: true, parentId: true },
      });
      if (!folder) throw new OwnedFolderNotFoundError();

      if (!name) return folder.parentId;

      await transaction.folder.update({
        where: { id: folder.id },
        data: { name },
      });
      return folder.parentId;
    });

    if (!name) {
      redirectToDirectoryError(
        res,
        user.username,
        parentId,
        "folder-name-invalid",
      );
      return;
    }

    res.redirect(
      303,
      directoryRedirect(user.username, parentId, { notice: "folder-renamed" }),
    );
  } catch (error) {
    if (error instanceof OwnedFolderNotFoundError) {
      res.status(404).render("404");
      return;
    }
    next(error);
  }
};

export const deleteFolder = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const folderId = parsePositiveInteger(req.params.folderId);

  if (folderId === null) {
    res.status(404).render("404");
    return;
  }

  try {
    const deletion = await runUserMutation(user.id, async (transaction) => {
      const folder = await transaction.folder.findFirst({
        where: { id: folderId, ownerId: user.id },
        select: { id: true, parentId: true },
      });
      if (!folder) throw new OwnedFolderNotFoundError();

      const deletedFolderIds = await getOwnedDescendantFolderIds(
        transaction,
        folder.id,
        user.id,
      );
      const storedFiles = await transaction.storedFile.findMany({
        where: {
          ownerId: user.id,
          folderId: { in: deletedFolderIds },
        },
        select: {
          ownerId: true,
          sizeBytes: true,
          storageKey: true,
          storageProvider: true,
        },
      });

      await enqueueStorageDeletions(transaction, storedFiles);
      await transaction.folder.delete({ where: { id: folder.id } });
      await reconcileStorageUsage(transaction, user.id);
      return {
        parentId: folder.parentId,
        storageKeys: storedFiles.map(({ storageKey }) => storageKey),
      };
    });

    await processStorageDeletionJobs(deletion.storageKeys);
    res.redirect(
      303,
      directoryRedirect(user.username, deletion.parentId, {
        notice: "folder-deleted",
      }),
    );
  } catch (error) {
    if (error instanceof OwnedFolderNotFoundError) {
      res.status(404).render("404");
      return;
    }
    next(error);
  }
};

export const downloadFile = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const fileId = parsePositiveInteger(req.params.fileId);

  if (fileId === null) {
    res.status(404).render("404");
    return;
  }

  try {
    const file = await prisma.storedFile.findFirst({
      where: { id: fileId, ownerId: user.id },
      select: {
        name: true,
        storageKey: true,
        storageProvider: true,
      },
    });

    if (!file) {
      res.status(404).render("404");
      return;
    }

    const downloadTarget = await getFileDownloadTarget(
      file.storageProvider,
      file.storageKey,
      file.name,
    );

    res.redirect(303, downloadTarget.url);
  } catch (error) {
    next(error);
  }
};

export const renameFile = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const fileId = parsePositiveInteger(req.params.fileId);

  if (fileId === null) {
    res.status(404).render("404");
    return;
  }

  const name = normalizeName(req.body.name, 255);

  try {
    const folderId = await runUserMutation(user.id, async (transaction) => {
      const file = await transaction.storedFile.findFirst({
        where: { id: fileId, ownerId: user.id },
        select: { id: true, folderId: true },
      });
      if (!file) throw new OwnedFileNotFoundError();

      if (name) {
        await transaction.storedFile.update({
          where: { id: file.id },
          data: { name },
        });
      }
      return file.folderId;
    });

    if (!name) {
      redirectToDirectoryError(res, user.username, folderId, "file-name-invalid");
      return;
    }

    res.redirect(
      303,
      directoryRedirect(user.username, folderId, { notice: "file-renamed" }),
    );
  } catch (error) {
    if (error instanceof OwnedFileNotFoundError) {
      res.status(404).render("404");
      return;
    }
    next(error);
  }
};

export const deleteFile = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const fileId = parsePositiveInteger(req.params.fileId);

  if (fileId === null) {
    res.status(404).render("404");
    return;
  }

  try {
    const deletion = await runUserMutation(user.id, async (transaction) => {
      const file = await transaction.storedFile.findFirst({
        where: { id: fileId, ownerId: user.id },
        select: {
          id: true,
          folderId: true,
          ownerId: true,
          sizeBytes: true,
          storageKey: true,
          storageProvider: true,
        },
      });
      if (!file) throw new OwnedFileNotFoundError();

      await enqueueStorageDeletions(transaction, [file]);
      await transaction.storedFile.delete({ where: { id: file.id } });
      await reconcileStorageUsage(transaction, user.id);
      return { folderId: file.folderId, storageKey: file.storageKey };
    });

    await processStorageDeletionJobs([deletion.storageKey]);
    res.redirect(
      303,
      directoryRedirect(user.username, deletion.folderId, {
        notice: "file-deleted",
      }),
    );
  } catch (error) {
    if (error instanceof OwnedFileNotFoundError) {
      res.status(404).render("404");
      return;
    }
    next(error);
  }
};
