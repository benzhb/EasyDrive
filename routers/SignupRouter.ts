import { Router } from "express";
import { attemptSignup, SignupPage } from "../controllers/SignupControlller.ts";
import {
    handleSignupValidationErrors,
    signupValidators,
} from "../validators/SignupValidators.ts";

const SignupRouter = Router();

// "/sign-up"
SignupRouter.get("/", SignupPage);
SignupRouter.post(
    "/",
    signupValidators,
    handleSignupValidationErrors,
    attemptSignup,
);

export default SignupRouter;
