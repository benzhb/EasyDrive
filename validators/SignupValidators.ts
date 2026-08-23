import {
    body,
    type ValidationChain,
    validationResult,
} from "express-validator";
import type { NextFunction, Request, Response } from "express";
import bcrypt from "bcryptjs";

export const signupValidators: ValidationChain[] = [
    body("username")
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage("Username must be 3–30 characters")
        .bail()
        .matches(/^[a-zA-Z0-9_-]+$/)
        .withMessage("Username contains invalid characters"),

    body("password")
        .isString()
        .bail()
        .isLength({ min: 8, max: 20 })
        .withMessage("Password must be 8–20 characters")
        .bail()
        .custom((value) => !bcrypt.truncates(value))
        .withMessage("Password is too long when encoded"),

    body("confirmPassword").custom((value, { req }) => {
        if (value !== req.body.password) {
            throw new Error("Passwords do not match");
        }

        return true;
    }),
];

export const handleSignupValidationErrors = (
    req: Request,
    res: Response,
    next: NextFunction,
) => {
    const result = validationResult(req);

    if (result.isEmpty()) {
        next();
        return;
    }

    res.status(422).render("signup", {
        errors: result.array(),
        values: {
            username: req.body.username,
        },
    });
};
