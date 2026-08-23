import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response } from "express";
import {
  canCreateChildFolder,
  folderDepthIsAllowed,
  type FolderTrailRecord,
} from "../lib/folders.ts";
import { MAX_FOLDER_DEPTH } from "../lib/limits.ts";
import {
  createConcurrencyLimiter,
  createRateLimiter,
} from "../lib/rateLimit.ts";

process.env.SESSION_SECRET ??= "test-session-secret-with-at-least-32-bytes";

test("CSRF tokens reject tampering and expiration", async () => {
  const {
    createCsrfToken,
    csrfCookieName,
    csrfTokenMatches,
    validCsrfToken,
  } = await import(
    "../lib/security.ts"
  );
  const token = createCsrfToken();
  const matchingRequest = {
    headers: { cookie: `${csrfCookieName}=${encodeURIComponent(token)}` },
    body: { _csrf: token },
  } as Request;

  assert.equal(validCsrfToken(token), true);
  assert.equal(csrfTokenMatches(matchingRequest), true);
  assert.equal(
    csrfTokenMatches({
      ...matchingRequest,
      body: { _csrf: `${token.slice(0, -1)}x` },
    } as Request),
    false,
  );
  assert.equal(validCsrfToken(`${token.slice(0, -1)}x`), false);
  assert.equal(validCsrfToken("not-a-token"), false);
  assert.equal(
    csrfTokenMatches({
      headers: {},
      body: { _csrf: token },
    } as Request),
    false,
  );
});

test("the password policy can detect bcrypt-truncated Unicode passwords", () => {
  const password = "😀".repeat(20);

  assert.equal([...password].length, 20);
  assert.equal(Buffer.byteLength(password), 80);
  assert.equal(bcrypt.truncates(password), true);
});

test("folder depth helpers stop creation beyond the configured depth", () => {
  const trail: FolderTrailRecord[] = Array.from(
    { length: MAX_FOLDER_DEPTH },
    (_, index) => ({
      id: index + 1,
      name: `folder-${index + 1}`,
      parentId: index === 0 ? null : index,
      depth: MAX_FOLDER_DEPTH - index,
    }),
  );

  assert.equal(folderDepthIsAllowed(trail), true);
  assert.equal(canCreateChildFolder(trail), false);
  assert.equal(folderDepthIsAllowed([...trail, trail.at(-1)!]), false);
});

test("rate limiter rejects requests after the configured maximum", () => {
  const limiter = createRateLimiter({
    windowMs: 60_000,
    max: 2,
    key: () => "test-client",
  });
  let nextCalls = 0;
  let statusCode = 200;
  let responseBody = "";
  const headers = new Map<string, string>();
  const request = { ip: "127.0.0.1", socket: {} } as Request;
  const response = {
    setHeader: (name: string, value: string) => headers.set(name, value),
    status: (code: number) => {
      statusCode = code;
      return response;
    },
    send: (body: string) => {
      responseBody = body;
      return response;
    },
  } as unknown as Response;
  const next = (() => {
    nextCalls += 1;
  }) as NextFunction;

  limiter(request, response, next);
  limiter(request, response, next);
  limiter(request, response, next);

  assert.equal(nextCalls, 2);
  assert.equal(statusCode, 429);
  assert.match(responseBody, /Too many requests/);
  assert.equal(headers.get("RateLimit-Remaining"), "0");
});

test("concurrency limiter releases its slot when a response finishes", () => {
  const limiter = createConcurrencyLimiter({ max: 1, key: () => "global" });
  const request = { ip: "127.0.0.1", socket: {} } as Request;
  let nextCalls = 0;
  let rejected = 0;

  const responseFor = (): Response => {
    const events = new EventEmitter();
    const response = Object.assign(events, {
      setHeader: () => undefined,
      status: () => response,
      send: () => {
        rejected += 1;
        return response;
      },
    });
    return response as unknown as Response;
  };

  const firstResponse = responseFor();
  const blockedResponse = responseFor();
  const finalResponse = responseFor();
  const next = (() => {
    nextCalls += 1;
  }) as NextFunction;

  limiter(request, firstResponse, next);
  limiter(request, blockedResponse, next);
  (firstResponse as unknown as EventEmitter).emit("finish");
  limiter(request, finalResponse, next);

  assert.equal(nextCalls, 2);
  assert.equal(rejected, 1);
});
