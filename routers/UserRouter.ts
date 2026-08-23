import { Router } from "express";
import { userDashboardPage } from "../controllers/UserController.ts";
import {
  createFolder,
  deleteFile,
  deleteFolder,
  downloadFile,
  renameFile,
  renameFolder,
  uploadFiles,
} from "../controllers/CRUDcontroller.ts";
import { receiveFileUploads } from "../lib/upload.ts";
import { requireAuthenticatedOwnership } from "../validators/userValidators.ts";

const UserRouter = Router({ mergeParams: true });

UserRouter.use(requireAuthenticatedOwnership);

// GET /:username and GET /:username/folders/:folderId
UserRouter.get("/", userDashboardPage);
UserRouter.get("/folders/:folderId", userDashboardPage);

// Folder changes return the user to the directory that was changed.
UserRouter.post("/folders", createFolder);
UserRouter.post("/folders/:folderId/rename", renameFolder);
UserRouter.post("/folders/:folderId/delete", deleteFolder);

// Multer only runs after the ownership middleware has authenticated the user.
UserRouter.post("/upload", receiveFileUploads, uploadFiles);
UserRouter.get("/files/:fileId/download", downloadFile);
UserRouter.post("/files/:fileId/rename", renameFile);
UserRouter.post("/files/:fileId/delete", deleteFile);

export default UserRouter;
