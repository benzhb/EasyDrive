import { mkdirSync } from "node:fs";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { directoryRedirect, parsePositiveInteger } from "./drivePaths.ts";
import { deleteTemporaryFile, TEMP_UPLOAD_ROOT } from "./fileStorage.ts";
import {
  csrfTokenMatches,
  InvalidCsrfTokenError,
} from "./security.ts";

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_FILES_PER_UPLOAD = 5;

mkdirSync(TEMP_UPLOAD_ROOT, { recursive: true });

const upload = multer({
  dest: TEMP_UPLOAD_ROOT,
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: MAX_FILES_PER_UPLOAD,
    fields: 2,
  },
  fileFilter: (req, file, callback) => {
    if (!csrfTokenMatches(req)) {
      callback(new InvalidCsrfTokenError());
      return;
    }

    callback(null, true);
  },
});

const receiveFiles = upload.array("files", MAX_FILES_PER_UPLOAD);

export const receiveFileUploads = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  receiveFiles(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof InvalidCsrfTokenError) {
      res
        .status(403)
        .send("Invalid or expired form token. Please reload and try again.");
      return;
    }

    if (!(error instanceof multer.MulterError)) {
      next(error);
      return;
    }

    const folderId = parsePositiveInteger(req.query.folderId);
    const errorCode =
      error.code === "LIMIT_FILE_SIZE" ? "file-too-large" : "upload-invalid";

    res.redirect(
      303,
      directoryRedirect(res.locals.authorizedDashboardUser.username, folderId, {
        error: errorCode,
      }),
    );
  });
};

export const requireUploadCsrfToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (csrfTokenMatches(req)) {
    next();
    return;
  }

  const files: Express.Multer.File[] = Array.isArray(req.files) ? req.files : [];
  await Promise.allSettled(files.map((file) => deleteTemporaryFile(file.path)));
  res
    .status(403)
    .send("Invalid or expired form token. Please reload and try again.");
};
