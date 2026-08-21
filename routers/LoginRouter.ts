import { Router } from "express";
import { attemptLogin, LoginPage } from "../controllers/LoginController.ts";

const LoginRouter = Router();

// "/login"
LoginRouter.get("/", LoginPage);
LoginRouter.post("/", attemptLogin);

export default LoginRouter;
