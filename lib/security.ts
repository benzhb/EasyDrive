import "dotenv/config";
import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";

const CSRF_COOKIE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;
const production = process.env.NODE_ENV === "production";

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) throw new Error("SESSION_SECRET is required");

export class InvalidCsrfTokenError extends Error {}

export const sessionCookieName = production
  ? "__Host-easydrive.sid"
  : "easydrive.sid";

export const csrfCookieName = production
  ? "__Host-easydrive.csrf"
  : "easydrive.csrf";

const cookieValue = (req: Request, name: string): string | null => {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  for (const cookie of cookieHeader.split(";")) {
    const separator = cookie.indexOf("=");
    if (separator === -1) continue;

    const cookieName = cookie.slice(0, separator).trim();
    if (cookieName !== name) continue;

    try {
      return decodeURIComponent(cookie.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }

  return null;
};

const tokenSignature = (payload: string): string =>
  createHmac("sha256", sessionSecret)
    .update(`easydrive-csrf:${payload}`)
    .digest("base64url");

export const createCsrfToken = (): string => {
  const payload = `${Date.now().toString(36)}.${randomBytes(32).toString("base64url")}`;
  return `${payload}.${tokenSignature(payload)}`;
};

const safeEqual = (left: string, right: string): boolean => {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return (
    leftBytes.length === rightBytes.length &&
    timingSafeEqual(leftBytes, rightBytes)
  );
};

export const validCsrfToken = (token: string | null): token is string => {
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [issuedAtText, nonce, suppliedSignature] = parts;
  if (!/^[a-z0-9]+$/.test(issuedAtText) || !/^[A-Za-z0-9_-]{43}$/.test(nonce)) {
    return false;
  }

  const issuedAt = Number.parseInt(issuedAtText, 36);
  const age = Date.now() - issuedAt;
  if (
    !Number.isSafeInteger(issuedAt) ||
    age < -CLOCK_SKEW_MS ||
    age > CSRF_COOKIE_MAX_AGE_MS
  ) {
    return false;
  }

  const payload = `${issuedAtText}.${nonce}`;
  return safeEqual(suppliedSignature, tokenSignature(payload));
};

export const csrfTokenMatches = (req: Request): boolean => {
  const cookieToken = cookieValue(req, csrfCookieName);
  const submittedToken =
    typeof req.body?._csrf === "string" ? req.body._csrf : null;

  return (
    validCsrfToken(cookieToken) &&
    typeof submittedToken === "string" &&
    safeEqual(cookieToken, submittedToken)
  );
};

declare global {
  namespace Express {
    interface Locals {
      csrfToken: string;
    }
  }
}

export const provideCsrfToken: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const existingToken = cookieValue(req, csrfCookieName);
  const csrfToken = validCsrfToken(existingToken)
    ? existingToken
    : createCsrfToken();

  if (csrfToken !== existingToken) {
    res.cookie(csrfCookieName, csrfToken, {
      httpOnly: true,
      sameSite: "strict",
      secure: production,
      path: "/",
      maxAge: CSRF_COOKIE_MAX_AGE_MS,
    });
  }

  res.locals.csrfToken = csrfToken;
  next();
};

export const requireCsrfToken: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (!csrfTokenMatches(req)) {
    res.status(403).send("Invalid or expired form token. Please reload and try again.");
    return;
  }

  next();
};

export const securityHeaders: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; base-uri 'none'; connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data:; object-src 'none'; script-src 'none'; style-src 'self'",
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");

  if (production) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000",
    );
  }

  next();
};

export const noStore: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  res.setHeader("Cache-Control", "no-store");
  next();
};

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: production,
  path: "/",
  maxAge: 24 * 60 * 60 * 1000,
};
