import { Router } from "express";
import { userDashboardPage } from "../controllers/UserController.ts";
import {
  createFolder,
  deleteFile,
  deleteFolder,
  downloadFile,
  renameFile,
  renameFolder,
  requireUploadCapacity,
  uploadFiles,
} from "../controllers/CRUDcontroller.ts";
import {
  receiveFileUploads,
  requireUploadCsrfToken,
} from "../lib/upload.ts";
import { requireAuthenticatedOwnership } from "../validators/userValidators.ts";
import {
  driveMutationRateLimiter,
  uploadGlobalConcurrencyLimiter,
  uploadGlobalRateLimiter,
  uploadRateLimiter,
  uploadUserConcurrencyLimiter,
} from "../lib/requestLimits.ts";
import { requireCsrfToken } from "../lib/security.ts";

const UserRouter = Router({ mergeParams: true });

UserRouter.use(requireAuthenticatedOwnership);

// GET /:username and GET /:username/folders/:folderId
UserRouter.get("/", userDashboardPage);
UserRouter.get("/folders/:folderId", userDashboardPage);

// Folder changes return the user to the directory that was changed.
UserRouter.post(
  "/folders",
  driveMutationRateLimiter,
  requireCsrfToken,
  createFolder,
);
UserRouter.post(
  "/folders/:folderId/rename",
  driveMutationRateLimiter,
  requireCsrfToken,
  renameFolder,
);
UserRouter.post(
  "/folders/:folderId/delete",
  driveMutationRateLimiter,
  requireCsrfToken,
  deleteFolder,
);

// Multer only runs after the ownership middleware has authenticated the user.
UserRouter.post(
  "/upload",
  driveMutationRateLimiter,
  uploadGlobalRateLimiter,
  uploadRateLimiter,
  uploadGlobalConcurrencyLimiter,
  uploadUserConcurrencyLimiter,
  requireUploadCapacity,
  receiveFileUploads,
  requireUploadCsrfToken,
  uploadFiles,
);
UserRouter.get("/files/:fileId/download", downloadFile);
UserRouter.post(
  "/files/:fileId/rename",
  driveMutationRateLimiter,
  requireCsrfToken,
  renameFile,
);
UserRouter.post(
  "/files/:fileId/delete",
  driveMutationRateLimiter,
  requireCsrfToken,
  deleteFile,
);

export default UserRouter;
