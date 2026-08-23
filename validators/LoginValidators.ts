import bcrypt from "bcryptjs";
import { body, validationResult } from "express-validator";
import type { NextFunction, Request, Response } from "express";

export const loginValidators = [
  body("username")
    .trim()
    .isLength({ min: 3, max: 30 })
    .bail()
    .matches(/^[a-zA-Z0-9_-]+$/),
  body("password")
    .isString()
    .bail()
    .isLength({ min: 8, max: 20 })
    .bail()
    .custom((value) => !bcrypt.truncates(value)),
];

export const handleLoginValidationErrors = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (validationResult(req).isEmpty()) {
    next();
    return;
  }

  res.redirect(303, "/log-in?error=invalid");
};
