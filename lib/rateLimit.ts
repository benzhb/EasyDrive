import type { NextFunction, Request, RequestHandler, Response } from "express";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimitOptions {
  windowMs: number;
  max: number;
  key: (req: Request) => string;
  maxEntries?: number;
}

interface ConcurrencyLimitOptions {
  max: number;
  key: (req: Request) => string;
}

const clientAddress = (req: Request): string =>
  req.ip || req.socket.remoteAddress || "unknown";

export const ipRateLimitKey = (prefix: string) => (req: Request): string =>
  `${prefix}:${clientAddress(req)}`;

export const authenticatedUserRateLimitKey =
  (prefix: string) =>
  (req: Request): string =>
    `${prefix}:${req.user?.id ?? clientAddress(req)}`;

export const usernameAndIpRateLimitKey =
  (prefix: string) =>
  (req: Request): string => {
    const username =
      typeof req.body?.username === "string"
        ? req.body.username.trim().toLowerCase().slice(0, 64)
        : "unknown";

    return `${prefix}:${clientAddress(req)}:${username}`;
  };

export const createRateLimiter = ({
  windowMs,
  max,
  key,
  maxEntries = 10_000,
}: RateLimitOptions): RequestHandler => {
  const entries = new Map<string, RateLimitEntry>();
  let lastSweep = 0;

  const sweepExpiredEntries = (now: number): void => {
    if (now - lastSweep < windowMs && entries.size < maxEntries) return;

    for (const [entryKey, entry] of entries) {
      if (entry.resetAt <= now) entries.delete(entryKey);
    }
    lastSweep = now;

    while (entries.size >= maxEntries) {
      const oldestKey = entries.keys().next().value as string | undefined;
      if (!oldestKey) break;
      entries.delete(oldestKey);
    }
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    sweepExpiredEntries(now);

    const entryKey = key(req);
    const previous = entries.get(entryKey);
    const entry =
      !previous || previous.resetAt <= now
        ? { count: 1, resetAt: now + windowMs }
        : { count: previous.count + 1, resetAt: previous.resetAt };

    entries.delete(entryKey);
    entries.set(entryKey, entry);

    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((entry.resetAt - now) / 1000),
    );

    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(retryAfterSeconds));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).send("Too many requests. Please try again later.");
      return;
    }

    next();
  };
};

export const createConcurrencyLimiter = ({
  max,
  key,
}: ConcurrencyLimitOptions): RequestHandler => {
  const activeRequests = new Map<string, number>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const entryKey = key(req);
    const active = activeRequests.get(entryKey) ?? 0;

    if (active >= max) {
      res.setHeader("Retry-After", "1");
      res.status(503).send("Server is busy. Please try again shortly.");
      return;
    }

    activeRequests.set(entryKey, active + 1);
    let released = false;

    const release = (): void => {
      if (released) return;
      released = true;

      const remaining = (activeRequests.get(entryKey) ?? 1) - 1;
      if (remaining <= 0) activeRequests.delete(entryKey);
      else activeRequests.set(entryKey, remaining);
    };

    res.once("finish", release);
    res.once("close", release);
    next();
  };
};
