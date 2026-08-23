import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response } from "express";
import { Prisma } from "../generated/prisma/client.ts";
import { prisma } from "../lib/prisma.ts";
import { MAX_USERS } from "../lib/limits.ts";

class AccountLimitExceededError extends Error {}

export const SignupPage = (req: Request, res: Response): void => {
    if (req.isAuthenticated()) {
        res.redirect(`/${req.user.username}`);
        return;
    }

    res.render("signup", {
        errors: [],
        values: { username: "" },
    });
};

export const attemptSignup = async (
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> => {
    const username =
        typeof req.body.username === "string" ? req.body.username.trim() : "";

    const password =
        typeof req.body.password === "string" ? req.body.password : "";

    const confirmPassword =
        typeof req.body.confirmPassword === "string"
            ? req.body.confirmPassword
            : "";

    if (!username || !password || !confirmPassword) {
        res.status(400).render("signup", {
            errors: [{ msg: "All fields are required" }],
            values: { username },
        });
        return;
    }

    if (password !== confirmPassword) {
        res.status(400).render("signup", {
            errors: [{ msg: "Passwords do not match" }],
            values: { username },
        });
        return;
    }

    try {
        const [existingUser, userCount] = await Promise.all([
            prisma.user.findUnique({
                where: { username },
                select: { id: true },
            }),
            prisma.user.count(),
        ]);

        if (existingUser) {
            res.status(409).render("signup", {
                errors: [{ msg: "That username is already taken" }],
                values: { username },
            });
            return;
        }

        if (userCount >= MAX_USERS) {
            throw new AccountLimitExceededError();
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        await prisma.$transaction(async (transaction) => {
            await transaction.$queryRaw(Prisma.sql`
                SELECT pg_advisory_xact_lock(116210312)
            `);

            const lockedUserCount = await transaction.user.count();
            if (lockedUserCount >= MAX_USERS) {
                throw new AccountLimitExceededError();
            }

            await transaction.user.create({
                data: {
                    username,
                    hashedPassword,
                },
            });
        });

        res.redirect("/log-in");
    } catch (error) {
        if (error instanceof AccountLimitExceededError) {
            res.status(503).render("signup", {
                errors: [{ msg: "EasyDrive has reached its account limit" }],
                values: { username },
            });
            return;
        }

        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            res.status(409).render("signup", {
                errors: [{ msg: "That username is already taken" }],
                values: { username },
            });
            return;
        }

        next(error);
    }
};
