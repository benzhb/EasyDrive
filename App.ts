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
import {
    noStore,
    provideCsrfToken,
    securityHeaders,
    sessionCookieName,
    sessionCookieOptions,
} from "./lib/security.ts";
import { startStorageCleanupWorker } from "./lib/storageCleanup.ts";
import { assertPrivateStorageBucket } from "./lib/supabase.ts";

//Serialization + local Strategy
passport.use(strategy);
const app = express();

app.disable("x-powered-by");

const trustProxyHopsText = process.env.TRUST_PROXY_HOPS ?? "0";
const trustProxyHops = Number(trustProxyHopsText);
if (
    !Number.isInteger(trustProxyHops) ||
    trustProxyHops < 0 ||
    trustProxyHops > 10
) {
    throw new Error("TRUST_PROXY_HOPS must be an integer between 0 and 10");
}
if (trustProxyHops > 0) app.set("trust proxy", trustProxyHops);

app.set("views", path.join(import.meta.dirname, "views"));
app.set("view engine", "ejs");
app.use(securityHeaders);
app.use(
    express.static(path.join(import.meta.dirname, "public"), {
        maxAge: process.env.NODE_ENV === "production" ? "1h" : 0,
    }),
);
app.use(noStore);

passport.serializeUser(authenticationSerialize);
passport.deserializeUser(authenticationDeserialize);

//Session
app.use(
    express.urlencoded({ extended: false, limit: "32kb", parameterLimit: 10 }),
);

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
    throw new Error("SESSION_SECRET is required");
}
if (Buffer.byteLength(sessionSecret, "utf8") < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 bytes");
}

if (process.env.APP_ORIGIN) {
    const appOrigin = new URL(process.env.APP_ORIGIN);
    if (appOrigin.origin !== process.env.APP_ORIGIN.replace(/\/$/, "")) {
        throw new Error("APP_ORIGIN must be an origin without a path or query");
    }
    if (process.env.NODE_ENV === "production" && appOrigin.protocol !== "https:") {
        throw new Error("APP_ORIGIN must use HTTPS in production");
    }
}

app.use(
    session({
        name: sessionCookieName,
        secret: sessionSecret,
        resave: false,
        saveUninitialized: false,

        store: new PrismaSessionStore(prisma, {
            checkPeriod: 2 * 60 * 1000,
            dbRecordIdIsSessionId: true,
            dbRecordIdFunction: undefined,
        }),

        cookie: sessionCookieOptions,
    }),
);
app.use(provideCsrfToken);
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

await assertPrivateStorageBucket();
startStorageCleanupWorker();

app.listen(3000, (error) => {
    if (error) {
        console.log(error);
    }
    console.log("app listening on port 3000!");
});
