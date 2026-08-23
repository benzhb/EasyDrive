import express from "express";
import session from "express-session";
import passport from "passport";
import {
    authenticationDeserialize,
    authenticationSerialize,
    strategy,
} from "./db/authentication.ts";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import { PrismaSessionStore } from "@quixo3/prisma-session-store";

//Routers
import MainRouter from "./routers/MainRouter.ts";
import LoginRouter from "./routers/LoginRouter.ts";
import SignupRouter from "./routers/SignupRouter.ts";
import { NotFoundController } from "./controllers/NotFoundController.ts";
import UserRouter from "./routers/UserRouter.ts";
import { prisma } from "./lib/prisma.ts";

//Serialization + local Strategy
passport.use(strategy);
const app = express();

app.set("views", path.join(import.meta.dirname, "views"));
app.set("view engine", "ejs");
app.use(express.static(path.join(import.meta.dirname, "public")));

passport.serializeUser(authenticationSerialize);
passport.deserializeUser(authenticationDeserialize);

//Session
app.use(express.urlencoded({ extended: false }));

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
    throw new Error("SESSION_SECRET is required");
}

app.use(
    session({
        secret: sessionSecret,
        resave: false,
        saveUninitialized: false,

        store: new PrismaSessionStore(prisma, {
            checkPeriod: 2 * 60 * 1000,
            dbRecordIdIsSessionId: true,
            dbRecordIdFunction: undefined,
        }),

        cookie: {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            maxAge: 1000 * 60 * 60 * 24,
        },
    }),
);
app.use(passport.initialize());
app.use(passport.session());

// "/" Home page
// "/log-in" login page
// "/sign-up" sign up page
// "/:username" brings up the user's files (ONLY allow the user)
// /{*random} brings error 404 page

app.use("/", MainRouter);
app.use("/log-in", LoginRouter);
app.use("/sign-up", SignupRouter);
app.use("/:username", UserRouter);

app.use(NotFoundController);

app.use(
    (error: unknown, req: Request, res: Response, next: NextFunction): void => {
        console.error(error);
        res.status(500).send("Something went wrong");
    },
);

app.listen(3000, (error) => {
    if (error) {
        console.log(error);
    }
    console.log("app listening on port 3000!");
});
