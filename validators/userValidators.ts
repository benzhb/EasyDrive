import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.ts";

export interface AuthorizedDashboardUser {
    id: number;
    username: string;
    storageUsedBytes: number;
    storageLimitBytes: number;
}

declare global {
    namespace Express {
        interface Locals {
            authorizedDashboardUser: AuthorizedDashboardUser;
        }
    }
}

export const requireAuthenticatedOwnership = async (
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> => {
    if (!req.isAuthenticated()) {
        res.redirect("/log-in");
        return;
    }

    const requestedUsername =
        typeof req.params.username === "string" ? req.params.username : "";

    try {
        const requestedUser = await prisma.user.findUnique({
            where: { username: requestedUsername },
            select: {
                id: true,
                username: true,
                storageUsedBytes: true,
                storageLimitBytes: true,
            },
        });

        if (!requestedUser || req.user.id !== requestedUser.id) {
            res.status(404).render("404");
            return;
        }

        res.locals.authorizedDashboardUser = requestedUser;
        next();
    } catch (error) {
        next(error);
    }
};
