import {
  AUTH_RATE_LIMIT_GLOBAL_MAX,
  AUTH_RATE_LIMIT_IP_MAX,
  AUTH_RATE_LIMIT_WINDOW_MS,
  DRIVE_MUTATION_RATE_LIMIT_MAX,
  DRIVE_MUTATION_RATE_LIMIT_WINDOW_MS,
  SIGNUP_RATE_LIMIT_IP_MAX,
  SIGNUP_RATE_LIMIT_WINDOW_MS,
  UPLOAD_RATE_LIMIT_MAX,
  UPLOAD_RATE_LIMIT_GLOBAL_MAX,
  UPLOAD_RATE_LIMIT_WINDOW_MS,
} from "./limits.ts";
import {
  authenticatedUserRateLimitKey,
  createConcurrencyLimiter,
  createRateLimiter,
  ipRateLimitKey,
  usernameAndIpRateLimitKey,
} from "./rateLimit.ts";

export const authGlobalRateLimiter = createRateLimiter({
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
  max: AUTH_RATE_LIMIT_GLOBAL_MAX,
  key: () => "auth:global",
});

export const authConcurrencyLimiter = createConcurrencyLimiter({
  max: 4,
  key: () => "auth:global",
});

export const authIpRateLimiter = createRateLimiter({
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
  max: AUTH_RATE_LIMIT_IP_MAX,
  key: ipRateLimitKey("auth-ip"),
});

export const loginCredentialRateLimiter = createRateLimiter({
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
  max: 10,
  key: usernameAndIpRateLimitKey("login"),
});

export const signupIpRateLimiter = createRateLimiter({
  windowMs: SIGNUP_RATE_LIMIT_WINDOW_MS,
  max: SIGNUP_RATE_LIMIT_IP_MAX,
  key: ipRateLimitKey("signup"),
});

export const driveMutationRateLimiter = createRateLimiter({
  windowMs: DRIVE_MUTATION_RATE_LIMIT_WINDOW_MS,
  max: DRIVE_MUTATION_RATE_LIMIT_MAX,
  key: authenticatedUserRateLimitKey("drive-mutation"),
});

export const uploadRateLimiter = createRateLimiter({
  windowMs: UPLOAD_RATE_LIMIT_WINDOW_MS,
  max: UPLOAD_RATE_LIMIT_MAX,
  key: authenticatedUserRateLimitKey("upload"),
});

export const uploadGlobalRateLimiter = createRateLimiter({
  windowMs: UPLOAD_RATE_LIMIT_WINDOW_MS,
  max: UPLOAD_RATE_LIMIT_GLOBAL_MAX,
  key: () => "upload:global",
});

export const uploadGlobalConcurrencyLimiter = createConcurrencyLimiter({
  max: 10,
  key: () => "upload:global",
});

export const uploadUserConcurrencyLimiter = createConcurrencyLimiter({
  max: 1,
  key: authenticatedUserRateLimitKey("upload-concurrency"),
});
