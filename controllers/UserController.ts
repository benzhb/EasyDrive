import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.ts";
import { directoryPath, parsePositiveInteger } from "../lib/drivePaths.ts";

export interface DashboardFolderView {
  id: number;
  name: string;
  itemCount: number;
  updatedAt: string;
  href: string;
  renameAction: string;
  deleteAction: string;
}

export interface DashboardFileView {
  id: number;
  name: string;
  kind: string;
  size: string;
  updatedAt: string;
  downloadUrl: string;
  renameAction: string;
  deleteAction: string;
}

interface DashboardBreadcrumb {
  label: string;
  href: string;
}

interface DashboardMessage {
  tone: "success" | "error";
  text: string;
}

interface UserDashboardViewModel {
  currentUser: Express.User;
  dashboardPath: string;
  currentFolderId: number | null;
  currentFolderName: string;
  breadcrumbs: DashboardBreadcrumb[];
  folders: DashboardFolderView[];
  files: DashboardFileView[];
  message: DashboardMessage | null;
  storage: {
    used: string;
    total: string;
    percent: number;
  };
}

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB"];
  const unitIndex = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** unitIndex;
  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
};

const formatUpdatedAt = (date: Date): string =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  }).format(date);

const fileKind = (name: string): string => {
  const extension = path.extname(name).slice(1).toUpperCase();
  return extension && extension.length <= 5 ? extension : "FILE";
};

const queryValue = (value: unknown): string | null => {
  const normalized = Array.isArray(value) ? value[0] : value;
  return typeof normalized === "string" ? normalized : null;
};

const dashboardMessage = (req: Request): DashboardMessage | null => {
  const notices: Record<string, string> = {
    "folder-created": "Folder created.",
    "folder-renamed": "Folder renamed.",
    "folder-deleted": "Folder and its contents deleted.",
    "files-uploaded": "Upload complete.",
    "file-renamed": "File renamed.",
    "file-deleted": "File deleted.",
  };
  const errors: Record<string, string> = {
    "folder-name-invalid": "Folder names must be 1–120 characters.",
    "file-name-invalid": "File names must be 1–255 characters.",
    "file-too-large": "Each file must be no larger than 25 MB.",
    "upload-invalid": "Upload up to five files at a time.",
    "storage-limit": "That upload would exceed your storage limit.",
    "no-files": "Choose at least one file to upload.",
  };
  const notice = queryValue(req.query.notice);
  const error = queryValue(req.query.error);

  if (error && errors[error]) return { tone: "error", text: errors[error] };
  if (notice && notices[notice]) {
    return { tone: "success", text: notices[notice] };
  }

  return null;
};

export const userDashboardPage = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = res.locals.authorizedDashboardUser;
  const hasFolderParameter = req.params.folderId !== undefined;
  const currentFolderId = hasFolderParameter
    ? parsePositiveInteger(req.params.folderId)
    : null;

  if (hasFolderParameter && currentFolderId === null) {
    res.status(404).render("404");
    return;
  }

  try {
    const currentFolder =
      currentFolderId === null
        ? null
        : await prisma.folder.findFirst({
            where: { id: currentFolderId, ownerId: user.id },
            select: { id: true, name: true, parentId: true },
          });

    if (currentFolderId !== null && !currentFolder) {
      res.status(404).render("404");
      return;
    }

    const [folderRecords, fileRecords] = await Promise.all([
      prisma.folder.findMany({
        where: { ownerId: user.id, parentId: currentFolderId },
        include: {
          _count: { select: { children: true, files: true } },
        },
        orderBy: [{ name: "asc" }, { id: "asc" }],
      }),
      prisma.storedFile.findMany({
        where: { ownerId: user.id, folderId: currentFolderId },
        orderBy: [{ name: "asc" }, { id: "asc" }],
      }),
    ]);

    const dashboardPath = directoryPath(user.username, null);
    const breadcrumbs: DashboardBreadcrumb[] = [
      { label: "My Drive", href: dashboardPath },
    ];

    if (currentFolder) {
      const folderTrail: Array<{ id: number; name: string; parentId: number | null }> = [];
      let trailFolder: typeof currentFolder | null = currentFolder;

      while (trailFolder) {
        folderTrail.unshift(trailFolder);
        trailFolder =
          trailFolder.parentId === null
            ? null
            : await prisma.folder.findFirst({
                where: { id: trailFolder.parentId, ownerId: user.id },
                select: { id: true, name: true, parentId: true },
              });
      }

      for (const folder of folderTrail) {
        breadcrumbs.push({
          label: folder.name,
          href: directoryPath(user.username, folder.id),
        });
      }
    }

    const folders: DashboardFolderView[] = folderRecords.map((folder) => ({
      id: folder.id,
      name: folder.name,
      itemCount: folder._count.children + folder._count.files,
      updatedAt: formatUpdatedAt(folder.updatedAt),
      href: directoryPath(user.username, folder.id),
      renameAction: `${dashboardPath}/folders/${folder.id}/rename`,
      deleteAction: `${dashboardPath}/folders/${folder.id}/delete`,
    }));

    const files: DashboardFileView[] = fileRecords.map((file) => ({
      id: file.id,
      name: file.name,
      kind: fileKind(file.name),
      size: formatBytes(file.sizeBytes),
      updatedAt: formatUpdatedAt(file.updatedAt),
      downloadUrl: `${dashboardPath}/files/${file.id}/download`,
      renameAction: `${dashboardPath}/files/${file.id}/rename`,
      deleteAction: `${dashboardPath}/files/${file.id}/delete`,
    }));

    const viewModel: UserDashboardViewModel = {
      currentUser: user,
      dashboardPath,
      currentFolderId,
      currentFolderName: currentFolder?.name ?? "My Drive",
      breadcrumbs,
      folders,
      files,
      message: dashboardMessage(req),
      storage: {
        used: formatBytes(user.storageUsedBytes),
        total: formatBytes(user.storageLimitBytes),
        percent:
          user.storageLimitBytes === 0
            ? 0
            : Math.min(
                100,
                Math.round(
                  (user.storageUsedBytes / user.storageLimitBytes) * 100,
                ),
              ),
      },
    };

    res.render("userdashboard", viewModel);
  } catch (error) {
    next(error);
  }
};
