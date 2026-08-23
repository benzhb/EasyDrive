import { Router } from "express";
import { attemptLogin, LoginPage } from "../controllers/LoginController.ts";
import {
  authGlobalRateLimiter,
  authIpRateLimiter,
  authConcurrencyLimiter,
  loginCredentialRateLimiter,
} from "../lib/requestLimits.ts";
import { requireCsrfToken } from "../lib/security.ts";
import {
  handleLoginValidationErrors,
  loginValidators,
} from "../validators/LoginValidators.ts";

const LoginRouter = Router();

// "/login"
LoginRouter.get("/", LoginPage);
LoginRouter.post(
  "/",
  authGlobalRateLimiter,
  authIpRateLimiter,
  loginCredentialRateLimiter,
  authConcurrencyLimiter,
  requireCsrfToken,
  loginValidators,
  handleLoginValidationErrors,
  attemptLogin,
);

export default LoginRouter;
