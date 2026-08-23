import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.ts";
import {
  directoryRedirect,
  parsePositiveInteger,
} from "../lib/drivePaths.ts";
import {
  deleteStoredFile,
  deleteTemporaryFile,
  getFileDownloadTarget,
  persistUploadedFile,
  type PersistedUpload,
} from "../lib/fileStorage.ts";

class StorageQuotaExceededError extends Error {}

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
  await Promise.allSettled(files.map((file) => deleteTemporaryFile(file.path)));
};

const cleanUpPersistedFiles = async (
  files: PersistedUpload[],
): Promise<void> => {
  await Promise.allSettled(
    files.map((file) =>
      deleteStoredFile(file.storageProvider, file.storageKey),
    ),
  );
};

const requireOwnedFolder = async (folderId: number, ownerId: number) =>
  prisma.folder.findFirst({
    where: { id: folderId, ownerId },
    select: { id: true, parentId: true },
  });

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

  try {
    if (parent.id !== null && !(await requireOwnedFolder(parent.id, user.id))) {
      res.status(404).render("404");
      return;
    }

    if (!name) {
      res.redirect(
        303,
        directoryRedirect(user.username, parent.id, {
          error: "folder-name-invalid",
        }),
      );
      return;
    }

    await prisma.folder.create({
      data: {
        name,
        ownerId: user.id,
        parentId: parent.id,
      },
    });

    res.redirect(
      303,
      directoryRedirect(user.username, parent.id, { notice: "folder-created" }),
    );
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
  const persistedFiles: PersistedUpload[] = [];

  try {
    if (folderId !== null && !(await requireOwnedFolder(folderId, user.id))) {
      await cleanUpTemporaryFiles(files);
      res.status(404).render("404");
      return;
    }

    if (files.length === 0) {
      res.redirect(
        303,
        directoryRedirect(user.username, folderId, { error: "no-files" }),
      );
      return;
    }

    if (totalUploadBytes > user.storageLimitBytes) {
      await cleanUpTemporaryFiles(files);
      res.redirect(
        303,
        directoryRedirect(user.username, folderId, {
          error: "storage-limit",
        }),
      );
      return;
    }

    for (const file of files) {
      persistedFiles.push(
        await persistUploadedFile(file.path, user.id, file.mimetype),
      );
    }

    // Multer only stages files locally. Once Supabase has each object, these
    // temporary copies are no longer needed.
    await cleanUpTemporaryFiles(files);

    await prisma.$transaction(async (transaction) => {
      const quotaReservation = await transaction.user.updateMany({
        where: {
          id: user.id,
          storageUsedBytes: {
            lte: user.storageLimitBytes - totalUploadBytes,
          },
        },
        data: {
          storageUsedBytes: { increment: totalUploadBytes },
        },
      });

      if (quotaReservation.count !== 1) {
        throw new StorageQuotaExceededError();
      }

      await transaction.storedFile.createMany({
        data: files.map((file, index) => ({
          name: uploadedFileName(file.originalname),
          mimeType: file.mimetype || "application/octet-stream",
          sizeBytes: file.size,
          storageKey: persistedFiles[index].storageKey,
          storageProvider: persistedFiles[index].storageProvider,
          ownerId: user.id,
          folderId,
        })),
      });
    });

    res.redirect(
      303,
      directoryRedirect(user.username, folderId, { notice: "files-uploaded" }),
    );
  } catch (error) {
    await cleanUpPersistedFiles(persistedFiles);
    await cleanUpTemporaryFiles(files);

    if (error instanceof StorageQuotaExceededError) {
      res.redirect(
        303,
        directoryRedirect(user.username, folderId, {
          error: "storage-limit",
        }),
      );
      return;
    }

    next(error);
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

  try {
    const folder = await requireOwnedFolder(folderId, user.id);
    if (!folder) {
      res.status(404).render("404");
      return;
    }

    const name = normalizeName(req.body.name, 120);
    if (!name) {
      res.redirect(
        303,
        directoryRedirect(user.username, folder.parentId, {
          error: "folder-name-invalid",
        }),
      );
      return;
    }

    await prisma.folder.update({ where: { id: folder.id }, data: { name } });
    res.redirect(
      303,
      directoryRedirect(user.username, folder.parentId, {
        notice: "folder-renamed",
      }),
    );
  } catch (error) {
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
    const folder = await requireOwnedFolder(folderId, user.id);
    if (!folder) {
      res.status(404).render("404");
      return;
    }

    const allFolders = await prisma.folder.findMany({
      where: { ownerId: user.id },
      select: { id: true, parentId: true },
    });
    const deletedFolderIds = new Set<number>([folder.id]);

    let foundChild = true;
    while (foundChild) {
      foundChild = false;
      for (const possibleChild of allFolders) {
        if (
          possibleChild.parentId !== null &&
          deletedFolderIds.has(possibleChild.parentId) &&
          !deletedFolderIds.has(possibleChild.id)
        ) {
          deletedFolderIds.add(possibleChild.id);
          foundChild = true;
        }
      }
    }

    const storedFiles = await prisma.storedFile.findMany({
      where: {
        ownerId: user.id,
        folderId: { in: [...deletedFolderIds] },
      },
      select: {
        sizeBytes: true,
        storageKey: true,
        storageProvider: true,
      },
    });
    const deletedBytes = storedFiles.reduce(
      (total, file) => total + file.sizeBytes,
      0,
    );

    await prisma.$transaction([
      prisma.folder.delete({ where: { id: folder.id } }),
      prisma.user.update({
        where: { id: user.id },
        data: { storageUsedBytes: { decrement: deletedBytes } },
      }),
    ]);

    // Future Supabase boundary: enqueue these object deletions in a durable
    // cleanup job so a temporary Storage outage cannot leave billable orphans.
    const deletionResults = await Promise.allSettled(
      storedFiles.map((file) =>
        deleteStoredFile(file.storageProvider, file.storageKey),
      ),
    );
    for (const result of deletionResults) {
      if (result.status === "rejected") {
        console.error("Unable to remove stored file after folder deletion", result.reason);
      }
    }

    res.redirect(
      303,
      directoryRedirect(user.username, folder.parentId, {
        notice: "folder-deleted",
      }),
    );
  } catch (error) {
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

  try {
    const file = await prisma.storedFile.findFirst({
      where: { id: fileId, ownerId: user.id },
      select: { id: true, folderId: true },
    });

    if (!file) {
      res.status(404).render("404");
      return;
    }

    const name = normalizeName(req.body.name, 255);
    if (!name) {
      res.redirect(
        303,
        directoryRedirect(user.username, file.folderId, {
          error: "file-name-invalid",
        }),
      );
      return;
    }

    await prisma.storedFile.update({ where: { id: file.id }, data: { name } });
    res.redirect(
      303,
      directoryRedirect(user.username, file.folderId, {
        notice: "file-renamed",
      }),
    );
  } catch (error) {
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
    const file = await prisma.storedFile.findFirst({
      where: { id: fileId, ownerId: user.id },
      select: {
        id: true,
        folderId: true,
        sizeBytes: true,
        storageKey: true,
        storageProvider: true,
      },
    });

    if (!file) {
      res.status(404).render("404");
      return;
    }

    await prisma.$transaction([
      prisma.storedFile.delete({ where: { id: file.id } }),
      prisma.user.update({
        where: { id: user.id },
        data: { storageUsedBytes: { decrement: file.sizeBytes } },
      }),
    ]);

    // Future Supabase boundary: this helper will remove the object from the
    // private Supabase bucket. A production cleanup queue should retry failure.
    try {
      await deleteStoredFile(file.storageProvider, file.storageKey);
    } catch (storageError) {
      console.error("Unable to remove stored file after metadata deletion", storageError);
    }

    res.redirect(
      303,
      directoryRedirect(user.username, file.folderId, {
        notice: "file-deleted",
      }),
    );
  } catch (error) {
    next(error);
  }
};
