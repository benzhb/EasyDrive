import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.ts";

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

interface UserDashboardViewModel {
  currentUser: Express.User;
  dashboardPath: string;
  currentFolderName: string;
  breadcrumbs: DashboardBreadcrumb[];
  folders: DashboardFolderView[];
  files: DashboardFileView[];
  storage: {
    used: string;
    total: string;
    percent: number;
  };
}

export const userDashboardPage = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const requestedUsername =
    typeof req.params.username === "string" ? req.params.username : "";

  try {
    const requestedUser = await prisma.user.findUnique({
      where: { username: requestedUsername },
      select: {
        id: true,
        username: true,
      },
    });

    if (!requestedUser) {
      res.status(404).render("404");
      return;
    }

    if (!req.isAuthenticated()) {
      res.redirect("/log-in");
      return;
    }

    if (req.user.id !== requestedUser.id) {
      res.status(404).render("404");
      return;
    }

    const dashboardPath = `/${encodeURIComponent(requestedUser.username)}`;

    const viewModel: UserDashboardViewModel = {
      currentUser: requestedUser,
      dashboardPath,
      currentFolderName: "My Drive",
      breadcrumbs: [{ label: "My Drive", href: dashboardPath }],
      // Folder and File records will replace these arrays after their Prisma
      // models and migrations are added.
      folders: [],
      files: [],
      storage: {
        used: "0 B",
        total: "25 MB",
        percent: 0,
      },
    };

    res.render("userdashboard", viewModel);
  } catch (error) {
    next(error);
  }
};
