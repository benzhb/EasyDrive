import { Router } from "express";
import { attemptSignup, SignupPage } from "../controllers/SignupControlller.ts";
import {
    handleSignupValidationErrors,
    signupValidators,
} from "../validators/SignupValidators.ts";
import {
    authGlobalRateLimiter,
    authIpRateLimiter,
    authConcurrencyLimiter,
    signupIpRateLimiter,
} from "../lib/requestLimits.ts";
import { requireCsrfToken } from "../lib/security.ts";

const SignupRouter = Router();

// "/sign-up"
SignupRouter.get("/", SignupPage);
SignupRouter.post(
    "/",
    authGlobalRateLimiter,
    authIpRateLimiter,
    signupIpRateLimiter,
    authConcurrencyLimiter,
    requireCsrfToken,
    signupValidators,
    handleSignupValidationErrors,
    attemptSignup,
);

export default SignupRouter;
